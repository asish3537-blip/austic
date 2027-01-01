import { z } from "zod";
import { cancellationRefundSplit } from "@/lib/cancellation-refund-split";
import { readBoundedBody } from "@/lib/request-body";
import { canSkipMealDay, mealDayCutoff } from "@/lib/meal-day-cancellation";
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
  const customerId = user.id;
  const { orderId } = await context.params;
  const params = new URL(request.url).searchParams;
  const pause = params.get("pause") === "1";
  const preview = params.get("preview") === "1";
  const expected = request.headers.get("x-refund-quote");
  // Older native clients submit an explicit customer cancellation without a reason picker.
  const reason = z.enum(["PLANS_CHANGED","ORDER_MISTAKE","UNAVAILABLE","OTHER","CUSTOMER_REQUEST"])
    .safeParse(request.headers.get("x-cancellation-reason") ?? (expected === null ? "CUSTOMER_REQUEST" : ""));
  if (!reason.success) return NextResponse.json({error:"Choose a cancellation reason."},{status:400});
  const requestedPreference = params.get("refund") ?? "source";
  if (requestedPreference !== "source" && requestedPreference !== "wallet") return NextResponse.json({error:"Choose a valid refund method."},{status:400});
  const optedIn=request.headers.get("x-paustik-pay-credit")==="purchase-only-v1";
  const creditEnabled=process.env.PAUSTIK_ORDER_WALLET_REFUNDS==="true"||process.env.PAUSTIK_PAY_REFUND_CREDIT==="true";
  if(optedIn&&(!creditEnabled||requestedPreference!=="wallet"||(!preview&&!expected)))return NextResponse.json({error:"Review the refund destination again."},{status:409});
  const preference=optedIn?"wallet":"source";
  const payload = pause ? z.array(z.string().uuid()).min(1).max(7).safeParse(
    await readBoundedBody(request, 512).then(JSON.parse).catch(() => null)
  ) : null;
  if (pause && (!payload?.success || !payload.data.includes(orderId) || new Set(payload.data).size !== payload.data.length)) {
    return NextResponse.json({ error: "Choose meal days from one weekly plan." }, { status: 400 });
  }
  const orderIds = payload?.success ? payload.data : [orderId];
  try {
    const result = await prisma.$transaction(async (tx) => {
      await lockWallet(tx, customerId);
      const now = new Date();
      async function cancelDay(id: string, expectedSubscriptionId?: string) {
        const order = await tx.order.findFirst({ where: { id, customerId, subscriptionId: expectedSubscriptionId }, include: { payments: { include: { weeklyPayment: true } }, items: true, subscription: true, mother: { select: { userId: true } } } });
        if (!order) throw new Error("ORDER_NOT_FOUND");
        if (order.status === "CANCELLED") throw new Error("ALREADY_CANCELLED");
        if (order.status !== "ORDER_PLACED" && order.status !== "CONFIRMED") throw new Error("PREPARATION_STARTED");
        const cutoffAt = mealDayCutoff(order.scheduledFor, order.weeklyPaymentDueAt);
        if (!canSkipMealDay(order.status, cutoffAt, now)) throw new Error("CUTOFF_PASSED");

        if(await tx.paymentLedgerEntry.findFirst({where:{orderId:order.id,reference:{startsWith:"dispute:"}},select:{id:true}}))throw new Error("REFUND_REVIEW");
        const captured = order.payments.filter(payment => payment.status === "CAPTURED");
        const payment = captured[0];
        const walletUsedPaise = Math.round(Number((await tx.walletLedgerEntry.aggregate({
          where: { orderId: order.id, userId: customerId, direction: "DEBIT" }, _sum: { amount: true },
        }))._sum.amount ?? 0) * 100);
        const paidPaise = payment ? Math.round(Number(payment.amount) * 100) : 0;
        const paidTotalPaise = walletUsedPaise + paidPaise;
        if (captured.length > 1 || captured.some(row => row.provider !== "razorpay" || row.currency !== "INR")
          || paidTotalPaise > Math.round(Number(order.totalAmount) * 100)) throw new Error("REFUND_REVIEW");
        const split = cancellationRefundSplit(walletUsedPaise, paidPaise, Math.round(CANCELLATION_OPERATION_FEE_INR * 100), preference);
        const { feePaise, totalPaise: totalRefundPaise, gatewayPaise } = split;
        const credit = split.walletPaise / 100;
        if (payment && paidPaise > 0) {
          const group = payment.weeklyPayment;
          const providerOrderRef = group?.providerOrderRef ?? payment.idempotencyKey;
          const providerPaymentId = group?.providerPaymentId ?? payment.providerPaymentId;
          const config = razorpayConfig();
          if (!providerOrderRef || !providerPaymentId || !/^pay_[A-Za-z0-9]+$/.test(providerPaymentId) || !config
            || !readRazorpayOrderReference(providerOrderRef, razorpayMode(config.id))) throw new Error("REFUND_REVIEW");
          if(preference==="wallet"&&(
            await tx.orderSourceRefund.findUnique({where:{paymentId:payment.id}})||
            await tx.paymentLedgerEntry.findFirst({where:{orderId:order.id,category:"REFUND"}})
          ))throw Error("REFUND_REVIEW");
          if (!preview && gatewayPaise > 0) await tx.orderSourceRefund.create({ data: {
            paymentId: payment.id, providerOrderRef, providerPaymentId,
            capturedPaise: group?.amountPaise ?? paidPaise, amountPaise: gatewayPaise,
          } });
        }
        if (preview) return {paymentId:null, message:"", razorpayRefund:gatewayPaise/100,
          walletCredit:credit, cutoffAt:cutoffAt.toISOString(), subscriptionId:order.subscriptionId, split};
        const changed = await tx.order.updateMany({
          where: { id: order.id, status: { in: ["ORDER_PLACED", "CONFIRMED"] } },
          data: { status: "CANCELLED", paymentStatus: credit > 0
            ? credit >= Number(order.totalAmount) ? "REFUNDED" : "PARTIALLY_REFUNDED"
            : order.paymentStatus },
        });
        if (!changed.count) throw new Error("PREPARATION_STARTED");
        if (credit > 0) await tx.walletLedgerEntry.create({ data: {
          userId: customerId, orderId: order.id, subscriptionId: order.subscriptionId, direction: "CREDIT", amount: credit,
          reference: "cancel:" + order.id, description: "Paustik Pay refund for timely cancellation",
          metadata: { paidValue: paidTotalPaise / 100, operationFee: feePaise / 100 },
        } });
        const cancellation = await tx.cancellationRequest.create({ data: {
          userId: customerId, subscriptionId: order.subscriptionId, orderId: order.id, status: "APPROVED",
          reason: reason.data, refundAmount: totalRefundPaise / 100, decidedAt: now,
          ruleSnapshot: { ...(pause ? { requestedAction: "PAUSE" } : {}), cutoffHours: CANCELLATION_CUTOFF_HOURS, operationFeeINR: feePaise / 100,
            refundPreference: preference, creditConsent:optedIn?"purchase-only-v1":null, eligiblePaidValue: paidTotalPaise / 100, walletCreditINR: credit, razorpayRefundINR: gatewayPaise / 100 },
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
        await tx.orderEvent.create({ data: { orderId: order.id, actorUserId: customerId, status: "CANCELLED", detail: refundMessage } });
        await restoreUnpreparedCapacity(tx,order.items,Boolean(order.subscriptionId));
        await tx.notification.createMany({ data: [
          { userId: order.customerId, title: "Meal day cancelled", body: refundMessage, kind: "ORDER", entityId: order.id },
          { userId: order.mother.userId, title: "Meal day cancelled", body: "Order " + order.orderNumber + " was cancelled before the four-hour cutoff.", kind: "ORDER", entityId: order.id },
        ] });
        return {
          paymentId: gatewayPaise > 0 ? payment.id : null, message: refundMessage,
          razorpayRefund: gatewayPaise / 100, walletCredit: credit, cutoffAt: cutoffAt.toISOString(),
          subscriptionId: order.subscriptionId, split,
        };
      }

      const anchor = pause ? await tx.order.findFirst({
        where: { id: orderId, customerId, subscription: { status: "ACTIVE", preferences: { path: ["renewal"], equals: "MANUAL" } } },
        select: { subscriptionId: true },
      }) : null;
      if (pause && !anchor?.subscriptionId) throw new Error("PLAN_NOT_FOUND");

      const days: Awaited<ReturnType<typeof cancelDay>>[] = [];
      for (const id of orderIds) days.push(await cancelDay(id, anchor?.subscriptionId ?? undefined));

      const quote = (optedIn?"purchase-only-v1:":"")+days.map(({split},i)=>[orderIds[i],split.walletPaise,split.gatewayPaise,split.feePaise].join(",")).join("|");
      // A changed payment or fee rolls back every day, before any external call.
      if (!preview && expected !== null && expected !== quote) throw new Error("QUOTE_CHANGED");
      if (preview) return {days,quote,balance:null};
      const subscriptionId = days[0].subscriptionId;
      if (subscriptionId) {
        const remaining = await tx.order.count({ where: { subscriptionId, status: { not: "CANCELLED" } } });
        if (remaining === 0) await tx.subscription.update({ where: { id: subscriptionId }, data: { status: "CANCELLED", cancelledAt: now } });
        else await closeFinishedMealPlans(tx, now, subscriptionId);
      }
      return { days, balance: await walletBalance(tx, customerId) };
    });
    if (preview) return NextResponse.json({quote:result.quote, creditEnabled, refunds:result.days.map(day=>day.split)});
    scheduleEntityPush(orderIds);
    const paymentIds = [...new Set(result.days.flatMap(day => day.paymentId ? [day.paymentId] : []))];
    for (const paymentId of paymentIds) {
      await reconcileOrderRefund(paymentId).catch(() => console.error("Paustik refund reconciliation will retry."));
    }
    if (pause) return NextResponse.json({ cancelled: true, pausedDays: result.days.length });
    const { message, razorpayRefund, walletCredit, cutoffAt } = result.days[0];
    return NextResponse.json({ cancelled: true, message, razorpayRefund, walletCredit, cutoffAt, balance: result.balance });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "QUOTE_CHANGED") return NextResponse.json({error:"Payment changed. Check the refund again."},{status:409});
    if (code === "PLAN_NOT_FOUND") return NextResponse.json({ error: "This weekly plan is no longer available to pause." }, { status: 409 });
    if (code === "ORDER_NOT_FOUND") return NextResponse.json({ error: "Order not found." }, { status: 404 });
    if (code === "PREPARATION_STARTED") return NextResponse.json({ error: "This meal is already in preparation and can no longer be cancelled online. Contact Paustik support." }, { status: 409 });
    if (code === "CUTOFF_PASSED") return NextResponse.json({ error: "The cancellation deadline for this meal has passed." }, { status: 409 });
    if (code === "REFUND_REVIEW") return NextResponse.json({ error: "This payment needs a refund review. Contact Paustik support." }, { status: 409 });
    if (code === "ALREADY_CANCELLED") return NextResponse.json({ error: "This order day is already cancelled." }, { status: 409 });
    console.error("Paustik customer cancellation failed.", code || "unknown error");
    return serviceUnavailable();
  }
}
