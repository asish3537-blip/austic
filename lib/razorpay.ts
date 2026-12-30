import {verifyTripBalance} from "./cod";
import {sameDay} from "./meal-dispatch-day";
import { expireWeeklyMeal } from "@/lib/weekly-meal-deadlines";
import {scheduleCourierOffers} from "./courier-offers";
import {razorpayMode,razorpayOrderReference} from "@/lib/razorpay-order-reference";
import { scheduleEntityPush } from "@/lib/web-push";
export { validRazorpaySignature } from "@/lib/razorpay-signature";
import { prisma } from "@/lib/prisma";
import { lockWallet } from "@/lib/marketplace-rules";

export function razorpayConfig() {
  const id = process.env.RAZORPAY_KEY_ID?.trim();
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
  return id && /^rzp_(live|test)_[A-Za-z0-9]+$/.test(id) && secret ? { id, secret } : null;
}
export async function razorpayRequest(path: string, data?: unknown, refundKey?: string) {
  const config = razorpayConfig();
  if (!config) throw new Error("Razorpay is not configured.");
  const response = await fetch("https://api.razorpay.com/v1/" + path, {
    method: data ? "POST" : "GET", headers: { Authorization: "Basic " + Buffer.from(config.id + ":" + config.secret).toString("base64"), "Content-Type": "application/json", ...(refundKey ? { "X-Refund-Idempotency": refundKey } : {}) },
    ...(data ? { body: JSON.stringify(data) } : {}), cache: "no-store", signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Razorpay could not complete the request.");
  return response.json();
}
export async function recordRazorpayReceipt(providerOrderId: string, paymentId: string) {
  const result=await recordKnownReceipt(providerOrderId,paymentId);
  if(!result) throw new Error("Unknown payment order.");
  return result;
}

// A shared merchant webhook may receive captures for unrelated products.
export async function recordKnownReceipt(providerOrderId:string,paymentId:string) {
  const config=razorpayConfig();if(!config)throw new Error("Razorpay is not configured.");
  const mode=razorpayMode(config.id);
  let matched = await prisma.payment.findUnique({ where: { idempotencyKey: razorpayOrderReference(mode,providerOrderId) }, include: { order: true } });
  if(!matched&&mode==="test")matched=await prisma.payment.findUnique({where:{idempotencyKey:"razorpay:"+providerOrderId},include:{order:true}});
  const row=matched;
  if (!row) return null;
  const remote = await razorpayRequest("payments/" + encodeURIComponent(paymentId));
  if (remote.id !== paymentId || remote.order_id !== providerOrderId || remote.currency !== "INR" || remote.amount !== Number(row.amount.mul(100).toFixed(0))) throw new Error("Payment details do not match this order.");
  if (remote.status !== "captured" || remote.captured !== true) return { paid: false };
  const receipt = await prisma.$transaction(async tx => {
    await lockWallet(tx, row.order.customerId);
    const current = await tx.payment.findUniqueOrThrow({ where: { id: row.id }, include: { order: {include:{mother:{select:{userId:true}}}} } });
    if (["CAPTURED", "REFUNDED", "PARTIALLY_REFUNDED"].includes(current.status) && current.providerPaymentId === paymentId) return { paid: true, refundPending: ["CANCELLED","FAILED"].includes(current.order.status) };
    if (current.status !== "PENDING") throw new Error("Payment already changed. Contact support.");
    const policy=current.order.policySnapshot;
    if(policy&&typeof policy==="object"&&"qrOnly" in policy&&policy.qrOnly===true){
      if(policy.providerMode!==mode||!current.amount.eq(row.amount))throw Error("Trip amount needs reconciliation.");
      await verifyTripBalance(tx,current.order,current);
    }
    const deadlineExpired = await expireWeeklyMeal(tx, row.orderId, new Date());
    await tx.payment.update({ where: { id: row.id }, data: { provider: "razorpay", providerPaymentId: paymentId, status: "CAPTURED", capturedAt: new Date() } });
    const closed = deadlineExpired || ["CANCELLED", "FAILED"].includes(current.order.status);
    const sourceRefundQueued = closed;
    if (sourceRefundQueued) {
      const amountPaise = Number(row.amount.mul(100).toFixed(0));
      await tx.orderSourceRefund.create({data:{paymentId:row.id,providerOrderRef:razorpayOrderReference(mode,providerOrderId),providerPaymentId:paymentId,capturedPaise:amountPaise,amountPaise}});
    }
    await tx.order.update({ where: { id: row.orderId }, data: { paymentStatus: "CAPTURED" } });
    await tx.paymentLedgerEntry.create({ data: { paymentId: row.id, orderId: row.orderId, category: "CUSTOMER_CHARGE", amount: row.amount, currency: "INR", reference: "razorpay:" + paymentId, metadata: { providerOrderId, paymentMode:mode, refundReviewRequired: closed && !sourceRefundQueued, sourceRefundQueued } } });
    await tx.orderEvent.create({ data: { orderId: row.orderId, status: deadlineExpired ? "CANCELLED" : current.order.status, detail: sourceRefundQueued ? "Late payment received. A refund to the original payment method was queued." : closed ? "Razorpay receipt confirmed after order closure. Operations must review a refund." : "Razorpay confirmed the captured payment." } });
    if (!closed && mode==="live" && current.order.orderNumber.startsWith("PS-") &&
        !current.order.subscriptionId && current.order.status==="ORDER_PLACED" &&
        sameDay(current.order.scheduledFor)) {
      await tx.notification.create({data:{
        userId:current.order.mother.userId,entityId:row.orderId,kind:"ORDER",
        title:"New paid meal order",emailPending:false,
        body:current.order.orderNumber+" is paid. Review today's order in your kitchen."
      }});
    }
    await tx.notification.create({ data: { userId: current.order.customerId, kind: "PAYMENT", entityId: row.orderId, title: sourceRefundQueued ? "Late payment refund queued" : closed ? "Payment needs review" : "Payment received", body: sourceRefundQueued ? "Your meal was cancelled. The Razorpay payment will go back to the original payment method." : closed ? "Payment arrived after this order closed. Contact Paustik for a refund review." : "Payment received for " + current.order.orderNumber + "." } });
    return { paid: true, refundReviewRequired: closed && !sourceRefundQueued, refundPending: sourceRefundQueued };
  });
  scheduleEntityPush([row.orderId]);
  if(!receipt.refundReviewRequired && !receipt.refundPending && mode==="live") scheduleCourierOffers([row.orderId]);
  return receipt;
}

