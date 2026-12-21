import { closeFinishedMealPlans } from "@/lib/meal-plan-lifecycle";
import { reconcileOrderRefund } from "@/lib/order-source-refund";
import { razorpayConfig } from "@/lib/razorpay";
import { razorpayMode, readRazorpayOrderReference } from "@/lib/razorpay-order-reference";
import {cancelCash,isCashOrder} from "@/lib/cod";
import {restoreUnpreparedCapacity} from "@/lib/restore-capacity";
import { scheduleEntityPush } from "@/lib/web-push";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin, serviceUnavailable } from "@/lib/http";
import { CANCELLATION_CUTOFF_HOURS, CANCELLATION_OPERATION_FEE_INR, lockWallet, walletBalance } from "@/lib/marketplace-rules";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ orderId: string }> }) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER" || user.status !== "ACTIVE") return NextResponse.json({ error: "An active customer account is required." }, { status: 403 });
  const { orderId } = await context.params;
  try {
    const result = await prisma.$transaction(async (tx) => {
      await lockWallet(tx, user.id);
      const order = await tx.order.findFirst({ where: { id: orderId, customerId: user.id }, include: { payments: { include: { weeklyPayment: true } }, items: true, subscription: true, mother: { select: { userId: true } } } });
      if (!order) throw new Error("ORDER_NOT_FOUND");
      if (order.status === "CANCELLED") throw new Error("ALREADY_CANCELLED");
      if (order.status !== "ORDER_PLACED" && order.status !== "CONFIRMED") throw new Error("PREPARATION_STARTED");
      const cutoffAt = order.weeklyPaymentDueAt ?? new Date(order.scheduledFor.getTime() - CANCELLATION_CUTOFF_HOURS * 60 * 60 * 1000);
      const now = new Date();
      if (now > cutoffAt) throw new Error("CUTOFF_PASSED");

      const captured = order.payments.filter(payment => payment.status === "CAPTURED");
      const payment = captured[0];
      const walletUsedPaise = Math.round(Number((await tx.walletLedgerEntry.aggregate({
        where: { orderId: order.id, userId: user.id, direction: "DEBIT" }, _sum: { amount: true },
      }))._sum.amount ?? 0) * 100);
      const paidPaise = payment ? Math.round(Number(payment.amount) * 100) : 0;
      const paidTotalPaise = walletUsedPaise + paidPaise;
      if (captured.length > 1 || captured.some(row => row.provider !== "razorpay" || row.currency !== "INR")
        || paidTotalPaise > Math.round(Number(order.totalAmount) * 100)) throw new Error("REFUND_REVIEW");
      const feePaise = Math.min(paidTotalPaise, Math.round(CANCELLATION_OPERATION_FEE_INR * 100));
      const totalRefundPaise = paidTotalPaise - feePaise;
      // Deduct the existing fee from the online share first, then the wallet
      // share if necessary. Neither source receives more than it paid.
      const credit = Math.min(walletUsedPaise, totalRefundPaise) / 100;
      const gatewayPaise = totalRefundPaise - Math.round(credit * 100);
      if (gatewayPaise && payment) {
        const group = payment.weeklyPayment;
        const providerOrderRef = group?.providerOrderRef ?? payment.idempotencyKey;
        const providerPaymentId = group?.providerPaymentId ?? payment.providerPaymentId;
        const config = razorpayConfig();
        if (!providerOrderRef || !providerPaymentId || !/^pay_[A-Za-z0-9]+$/.test(providerPaymentId) || !config
          || !readRazorpayOrderReference(providerOrderRef, razorpayMode(config.id))) throw new Error("REFUND_REVIEW");
        await tx.orderSourceRefund.create({ data: {
          paymentId: payment.id, providerOrderRef, providerPaymentId,
          capturedPaise: group?.amountPaise ?? paidPaise, amountPaise: gatewayPaise,
        } });
      }
      const changed = await tx.order.updateMany({
        where: { id: order.id, status: { in: ["ORDER_PLACED", "CONFIRMED"] } },
        data: { status: "CANCELLED", paymentStatus: credit > 0
          ? credit >= Number(order.totalAmount) ? "REFUNDED" : "PARTIALLY_REFUNDED"
          : order.paymentStatus },
      });
      if (!changed.count) throw new Error("PREPARATION_STARTED");
      if (credit > 0) await tx.walletLedgerEntry.create({ data: {
        userId: user.id, orderId: order.id, subscriptionId: order.subscriptionId, direction: "CREDIT", amount: credit,
        reference: "cancel:" + order.id, description: "Paustik Pay refund for timely cancellation",
        metadata: { paidValue: paidTotalPaise / 100, operationFee: feePaise / 100 },
      } });
      const cancellation = await tx.cancellationRequest.create({ data: {
        userId: user.id, subscriptionId: order.subscriptionId, orderId: order.id, status: "APPROVED",
        refundAmount: totalRefundPaise / 100, decidedAt: now,
        ruleSnapshot: { cutoffHours: CANCELLATION_CUTOFF_HOURS, operationFeeINR: feePaise / 100,
          eligiblePaidValue: paidTotalPaise / 100, walletCreditINR: credit, razorpayRefundINR: gatewayPaise / 100 },
      } });
      if (credit > 0) await tx.paymentLedgerEntry.create({ data: {
        orderId: order.id, category: "REFUND", amount: credit, currency: order.currency,
        reference: "wallet-cancellation:" + cancellation.id, metadata: { mode: "wallet-credit", operationFeeINR: feePaise / 100 },
      } });
      const refundMessage = [
        "Meal day cancelled.",
        credit > 0 ? "₹" + credit.toFixed(2) + " returned to Paustik Pay." : "",
        gatewayPaise > 0 ? "₹" + (gatewayPaise / 100).toFixed(2) + " scheduled for refund to your original payment method." : "",
        feePaise > 0 ? "Cancellation fee ₹" + (feePaise / 100).toFixed(2) + "." : "",
      ].filter(Boolean).join(" ");
      const delivery = await tx.delivery.findUnique({where:{orderId:order.id},select:{pickupAt:true,status:true,agent:{select:{userId:true}}}});
      if(delivery?.pickupAt || (delivery && ["PICKED_UP","OUT_FOR_DELIVERY","DELIVERED"].includes(delivery.status))) throw new Error("PREPARATION_STARTED");
      const cancelledDelivery = await tx.delivery.updateMany({
        where:{orderId:order.id,status:{in:["ASSIGNED","ACCEPTED","GOING_TO_PICKUP"]},pickupAt:null},
        data:{status:"CANCELLED",handoverNonce:null,failureReason:"Customer cancelled the meal day"},
      });
      if(cancelledDelivery.count && delivery?.agent) await tx.notification.create({data:{
        userId:delivery.agent.userId,entityId:order.id,kind:"DELIVERY",title:"Meal delivery cancelled",
        body:order.orderNumber+" was cancelled by the customer. Do not collect this order.",
      }});
      if(isCashOrder(order.policySnapshot))await cancelCash(tx,order.id);
      await tx.payment.updateMany({where:{orderId:order.id,status:"PENDING",provider:"not_configured"},data:{status:"FAILED"}});
      await tx.orderEvent.create({ data: { orderId: order.id, actorUserId: user.id, status: "CANCELLED", detail: refundMessage } });
      await restoreUnpreparedCapacity(tx,order.items,Boolean(order.subscriptionId));
      if (order.subscriptionId) {
        const remaining = await tx.order.count({ where: { subscriptionId: order.subscriptionId, status: { not: "CANCELLED" } } });
        if (remaining === 0) await tx.subscription.update({ where: { id: order.subscriptionId }, data: { status: "CANCELLED", cancelledAt: now } });
        else await closeFinishedMealPlans(tx, now, order.subscriptionId);
      }
      await tx.notification.createMany({ data: [
        { userId: order.customerId, title: "Meal day cancelled", body: refundMessage, kind: "ORDER", entityId: order.id },
        { userId: order.mother.userId, title: "Meal day cancelled", body: "Order " + order.orderNumber + " was cancelled before the four-hour cutoff.", kind: "ORDER", entityId: order.id },
      ] });
      return { paymentId: gatewayPaise > 0 ? payment.id : null, message: refundMessage,
        razorpayRefund: gatewayPaise / 100, walletCredit: credit, balance: await walletBalance(tx, user.id), cutoffAt: cutoffAt.toISOString() };
    });
    scheduleEntityPush([orderId]);
    const { paymentId, ...receipt } = result;
    if (paymentId) {
      await reconcileOrderRefund(paymentId).catch(() => console.error("Paustik refund reconciliation will retry."));
    }
    return NextResponse.json({ cancelled: true, ...receipt });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "ORDER_NOT_FOUND") return NextResponse.json({ error: "Order not found." }, { status: 404 });
    if (code === "PREPARATION_STARTED") return NextResponse.json({ error: "This meal is already in preparation and can no longer be cancelled online. Contact Paustik support." }, { status: 409 });
    if (code === "CUTOFF_PASSED") return NextResponse.json({ error: "The cancellation deadline for this meal has passed." }, { status: 409 });
    if (code === "REFUND_REVIEW") return NextResponse.json({ error: "This payment needs a refund review. Contact Paustik support." }, { status: 409 });
    if (code === "ALREADY_CANCELLED") return NextResponse.json({ error: "This order day is already cancelled." }, { status: 409 });
    console.error("Paustik customer cancellation failed.", code || "unknown error");
    return serviceUnavailable();
  }
}
