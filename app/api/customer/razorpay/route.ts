import {checkoutFailureReason} from "@/lib/razorpay-diagnostics";
import {isFulfillableCod,verifyTripBalance} from "@/lib/cod";
import {isQrAdvancePriceLocked,isQrAdvanceWindow,qrAdvanceWaiver} from "@/lib/pay-later";
import {requiresFullPlanPayment} from "@/lib/full-plan-payment";
import { reservationExpired } from "@/lib/meal-dispatch-day";
import {ensurePilotWallet} from "@/lib/pilot-wallet";
import {razorpayMode,razorpayOrderReference,readRazorpayOrderReference} from "@/lib/razorpay-order-reference";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { lockWallet } from "@/lib/marketplace-rules";
import { rejectCrossOrigin } from "@/lib/http";
import { razorpayConfig, razorpayRequest, validRazorpaySignature, recordRazorpayReceipt } from "@/lib/razorpay";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("reconcile"), orderId: z.string().uuid() }),
  z.object({ action: z.literal("checkout"), orderId: z.string().uuid(), expectedPaise:z.number().int().positive().optional() }),
  z.object({ action: z.literal("confirm"), orderId: z.string().uuid(), paymentId: z.string().regex(/^pay_[A-Za-z0-9]+$/), signature: z.string().regex(/^[a-f0-9]{64}$/i) }),
]);
const headers = { "Cache-Control": "private, no-store" };
export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request); if (originError) return originError;
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER" || user.status !== "ACTIVE") return NextResponse.json({ error: "An active customer account is required." }, { status: 403, headers });
  const input = schema.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Check the payment request." }, { status: 400, headers });
  const config = razorpayConfig();
  if (!config || !process.env.RAZORPAY_WEBHOOK_SECRET?.trim()) return NextResponse.json({ error: "Online checkout is temporarily unavailable." }, { status: 503, headers });
  const mode=razorpayMode(config.id);
  try {
    if (input.data.action === "confirm" || input.data.action === "reconcile") {

      const local = await prisma.payment.findFirst({ where: { orderId: input.data.orderId, provider: "razorpay", order: { customerId: user.id } } });
      const providerOrderId = readRazorpayOrderReference(local?.idempotencyKey,mode);
      if (!providerOrderId) return NextResponse.json({ paid: false }, { headers });
      if (input.data.action === "reconcile") {
        const list = await razorpayRequest("orders/" + encodeURIComponent(providerOrderId) + "/payments");
        const captured = list.items?.find((p: { status: string }) => p.status === "captured");
        return NextResponse.json(captured ? await recordRazorpayReceipt(providerOrderId, captured.id) : { paid: false }, { headers });
      }
      const { paymentId, signature } = input.data;
      if (!validRazorpaySignature(providerOrderId + "|" + paymentId, signature, config.secret)) return NextResponse.json({ error: "Payment verification failed." }, { status: 400, headers });
      return NextResponse.json(await recordRazorpayReceipt(providerOrderId, paymentId), { headers });
    }
    const result = await prisma.$transaction(async tx => {
      await lockWallet(tx, user.id);
      const order = await tx.order.findFirst({ where: { id: input.data.orderId, customerId: user.id }, include: { payments: true } });
      if (!order || ["CANCELLED", "FAILED"].includes(order.status) || order.paymentStatus !== "PENDING" || order.currency.trim() !== "INR") throw new Error("This order has no payable balance.");
      const policy=order.policySnapshot;
      const qr=!!policy&&typeof policy==="object"&&!Array.isArray(policy)&&"qrOnly" in policy&&policy.qrOnly===true;
      if (requiresFullPlanPayment(order.policySnapshot)) throw new Error("Pay the full subscription from Orders.");
      if (reservationExpired(order)) throw new Error("WEEKLY_PAYMENT_EXPIRED");
      const pending = order.payments.filter(p => p.status === "PENDING");

      if (pending.length !== 1 || pending[0].weeklyPaymentId || pending[0].amount.lte(0) || pending[0].amount.gt(order.totalAmount)) throw new Error("Contact support to reconcile this order.");
      const payment = pending[0];
      let waiver=0;
      if(qr&&policy&&typeof policy==="object"&&!Array.isArray(policy)){
        if(policy.providerMode!==mode||order.payments.length!==1||["DELIVERED","FAILED","CANCELLED"].includes(order.status))throw Error("Trip amount needs reconciliation.");
        const atDelivery=order.status==="OUT_FOR_DELIVERY"&&!!await tx.delivery.findFirst({where:{orderId:order.id,status:"OUT_FOR_DELIVERY",pickupAt:{not:null},agentId:{not:null}}});
        const locked=isQrAdvancePriceLocked(policy)&&payment.provider==="razorpay"&&!!readRazorpayOrderReference(payment.idempotencyKey,mode);
        if(!atDelivery&&!locked){
          // Early payment is a customer-authorized, versioned meal-only path.
          // Delivery QR collection remains available only after verified pickup.
          if(!isFulfillableCod(order)||!isQrAdvanceWindow(order.status))throw Error("Payment is available after pickup.");
          waiver=qrAdvanceWaiver({snapshot:policy,status:order.status,paymentStatus:order.paymentStatus,totalPaise:Number(order.totalAmount.mul(100).toFixed(0)),duePaise:Number(payment.amount.mul(100).toFixed(0)),payment});
          if(!waiver)throw Error("Payment is available after pickup.");
        }
        await verifyTripBalance(tx,order,payment);
      }
      // Old pending orders may already include a pilot-funded debit.
      if (mode === "live" && (order.orderNumber.startsWith("TEST-LIFE-") || user.email.endsWith("@paustik.invalid") ||
        (payment.amount.lt(order.totalAmount) && await ensurePilotWallet(tx,user.id)))) {
        throw new Error("WALLET_REVIEW");
      }
      const amount = Number(payment.amount.mul(100).toFixed(0))-waiver;
      if(input.data.action==="checkout"&&input.data.expectedPaise!==undefined&&input.data.expectedPaise!==amount)throw Error("PAYMENT_AMOUNT_CHANGED");
      let providerOrderId = payment.provider === "razorpay" ? readRazorpayOrderReference(payment.idempotencyKey,mode) : null;
      if(payment.provider==="razorpay"&&payment.idempotencyKey&&!providerOrderId)throw new Error("PAYMENT_MODE_CHANGED");
      if (!providerOrderId) {
        if(waiver&&policy&&typeof policy==="object"&&!Array.isArray(policy)){
          // Claim the current state and reduce the order total and payment
          // together. Never change an existing gateway checkout or a wallet debit.
          const claim=await tx.order.updateMany({where:{id:order.id,customerId:user.id,status:order.status,paymentStatus:"PENDING",totalAmount:order.totalAmount},data:{totalAmount:{decrement:waiver/100},policySnapshot:{...policy,collectionFeePaise:0,waivedCollectionFeePaise:waiver}}});
          if(claim.count!==1)throw Error("PAYMENT_AMOUNT_CHANGED");
          if(order.subscriptionId){
            const plan=await tx.subscription.findFirst({where:{id:order.subscriptionId,customerId:user.id},select:{mealPlanId:true}});
            if(!plan)throw Error("Trip amount needs reconciliation.");
            const adjusted=await tx.mealPlan.updateMany({where:{id:plan.mealPlanId,description:"Combined cart booking",currency:"INR",price:{gte:waiver/100},subscriptions:{every:{id:order.subscriptionId}}},data:{price:{decrement:waiver/100}}});
            if(adjusted.count!==1)throw Error("Trip amount needs reconciliation.");
          }
          await tx.orderEvent.create({data:{orderId:order.id,actorUserId:user.id,status:order.status,detail:"Delivery collection fee waived for advance online checkout."}});
        }
        const remote = await razorpayRequest("orders", { amount, currency: "INR", receipt: payment.id, partial_payment: false });
        if (!/^order_[A-Za-z0-9]+$/.test(remote.id) || remote.amount !== amount || remote.currency !== "INR") throw new Error("Checkout response did not match the order.");
        providerOrderId = remote.id as string;
        const changed=await tx.payment.updateMany({where:{id:payment.id,status:"PENDING",amount:payment.amount,idempotencyKey:payment.idempotencyKey,providerPaymentId:payment.providerPaymentId},data:{provider:"razorpay",idempotencyKey:razorpayOrderReference(mode,providerOrderId),...(waiver?{amount:amount/100}:{})}});
        if(changed.count!==1)throw Error("PAYMENT_AMOUNT_CHANGED");
      }
      return { key: config.id, providerOrderId, amount, currency: "INR", description: order.orderNumber };
    }, { timeout: 20000 });
    return NextResponse.json(result, { headers });
  } catch (error) {
    console.error("Razorpay checkout failed.", {action:input.data.action,reason:checkoutFailureReason(error)});
    return NextResponse.json({ error: error instanceof Error&&error.message==="PAYMENT_AMOUNT_CHANGED"?"Payment amount changed. Refresh your orders before continuing.":error instanceof Error&&error.message==="WEEKLY_PAYMENT_EXPIRED"?"The payment deadline for this meal has passed.":error instanceof Error&&error.message==="WALLET_REVIEW"?"This order requires wallet review. Contact support before paying.":error instanceof Error&&error.message==="PAYMENT_MODE_CHANGED"?"This checkout belongs to the previous payment setup. Contact support before starting a new payment.":"Could not complete this payment step. Refresh your orders or contact support." }, { status: 409, headers });
  }
}

