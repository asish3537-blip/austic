import {choseOrderCredit,claimOrderCredit} from "@/lib/order-wallet-refund";
import { closeFinishedMealPlans } from "@/lib/meal-plan-lifecycle";
import { queueFullSourceRefund } from "@/lib/order-source-refund";
import {cancelCash,isCashOrder} from "@/lib/cod";
import { prisma } from "@/lib/prisma";
import { lockWallet } from "@/lib/marketplace-rules";
import { lockCourier } from "@/lib/delivery-batches";
import { restoreUnpreparedCapacity } from "@/lib/restore-capacity";
import { scheduleEntityPush } from "@/lib/web-push";

import { OVERDUE_AFTER_MINUTES, overdueCutoff } from "./overdue-policy";
export { OVERDUE_AFTER_MINUTES };
export async function expireOverdueOrders(customerId?: string) {
  const now = new Date();
  const cutoff = overdueCutoff(now);
  const candidates = await prisma.order.findMany({ where: { ...(customerId ? { customerId } : {}), orderNumber: { not: { startsWith: "TEST-LIFE-" } }, status: { notIn: ["DELIVERED", "CANCELLED", "FAILED"] }, scheduledFor: { lte: cutoff }, OR: [{weeklyPaymentDueAt:null},{paymentStatus:{notIn:["PENDING","AUTHORIZED"]}}] }, select: { id: true, customerId: true }, orderBy: { scheduledFor: "asc" }, take: 50 });
  const cancelled: string[] = [];
  for (const candidate of candidates) {
    const changed = await prisma.$transaction(async tx => {
      await lockWallet(tx, candidate.customerId);
      const order = await tx.order.findUniqueOrThrow({ where: { id: candidate.id }, include: { delivery: { include: { agent: true } }, mother: true, payments: { include: { weeklyPayment: true } }, items: true } });
      if (["DELIVERED", "CANCELLED", "FAILED"].includes(order.status) || order.scheduledFor > cutoff || (order.weeklyPaymentDueAt && ["PENDING","AUTHORIZED"].includes(order.paymentStatus))) return false;
      if (order.delivery?.agentId) await lockCourier(tx, order.delivery.agentId);
      // Claim the still-open order before creating ledger entries. A concurrent
      // delivery or a reschedule invalidates this snapshot.
      const claimed = await tx.order.updateMany({
        where: {id:order.id, status:order.status, scheduledFor:order.scheduledFor, paymentStatus:order.paymentStatus},
        data: {status:"CANCELLED"}
      });
      if (!claimed.count) return false;
      const walletSpent = Number((await tx.walletLedgerEntry.aggregate({ where: { orderId: order.id, userId: order.customerId, direction: "DEBIT" }, _sum: { amount: true } }))._sum.amount ?? 0);
      const alreadyCredited = Number((await tx.walletLedgerEntry.aggregate({ where: { orderId: order.id, userId: order.customerId, direction: "CREDIT" }, _sum: { amount: true } }))._sum.amount ?? 0);
      const captured=order.payments.filter(payment=>["CAPTURED","PARTIALLY_REFUNDED"].includes(payment.status));
      let sourceRefund=0,serviceCredit=0,reviewRequired=false;
      if(captured.length===1&&captured[0].status==="CAPTURED"&&captured[0].provider==="razorpay"&&captured[0].currency==="INR"){
        const payment=captured[0];
        if(Math.round((walletSpent+Number(payment.amount))*100)>Math.round(Number(order.totalAmount)*100))reviewRequired=true;
        else if(choseOrderCredit(order.policySnapshot))serviceCredit=await claimOrderCredit(tx,order.id,payment.id);
        else if(await queueFullSourceRefund(tx,payment))sourceRefund=Number(payment.amount);
        else reviewRequired=true;
      }else if(captured.length)reviewRequired=true;
      const credit = serviceCredit+Math.round(Math.max(0, Math.min(Number(order.totalAmount), walletSpent) - alreadyCredited) * 100) / 100;
      if(!reviewRequired){
        const admins=await tx.user.findMany({where:{role:"ADMIN",status:"ACTIVE"},select:{id:true}});
        await tx.notification.createMany({data:admins.map(admin=>({userId:admin.id,kind:"ORDER",entityId:order.id,title:"Review delivery delay",body:order.orderNumber+" · Check kitchen readiness, pickup and delivery attempts. No automatic penalty."}))});
      }
      if(reviewRequired){
        const admins=await tx.user.findMany({where:{role:"ADMIN",status:"ACTIVE"},select:{id:true}});
        await tx.notification.createMany({data:admins.map(admin=>({userId:admin.id,kind:"PAYMENT",entityId:order.id,title:"Delayed order refund needs review",body:order.orderNumber+" · Reconcile original payment source; no gateway value was converted to wallet."}))});
      }
      if (credit > 0) {
        await tx.walletLedgerEntry.create({ data: { userId: order.customerId, orderId: order.id, subscriptionId: order.subscriptionId, direction: "CREDIT", amount: credit, reference: "overdue:" + order.id, description: "Eligible payment returned to Paustik Pay after two-hour delivery delay", metadata: { reason: "DELIVERY_OVERDUE", operationFeeINR: 0, mode: "wallet-credit" } } });
        await tx.paymentLedgerEntry.create({ data: { orderId: order.id, category: "REFUND", amount: credit, reference: "overdue:" + order.id, metadata: { mode: "wallet-credit", reason: "DELIVERY_OVERDUE" } } });
      }
      await tx.order.update({ where: { id: order.id }, data: { status: "CANCELLED", ...(credit > 0 ? { paymentStatus: sourceRefund>0||reviewRequired?"PARTIALLY_REFUNDED":"REFUNDED" } : {}) } });
      if(isCashOrder(order.policySnapshot))await cancelCash(tx,order.id);
      await tx.bulkDeliveryRequest.updateMany({ where: { orderId: order.id }, data: { status: "CANCELLED", version: { increment: 1 } } });
      await tx.payment.updateMany({ where: { orderId: order.id, provider: "not_configured", status: "PENDING" }, data: { status: "FAILED" } });
      await tx.delivery.updateMany({ where: { orderId: order.id }, data: { status: "CANCELLED", failureReason: "Two-hour delivery timeout", handoverNonce: null, currentLatitude: null, currentLongitude: null, currentAccuracyMeters: null, locationUpdatedAt: null, locationConsentAt: null, liveLocationAudience: null } });
      await tx.earning.updateMany({ where: { orderId: order.id, status: { in: ["PENDING", "AVAILABLE"] } }, data: { status: "REVERSED" } });
      if (["ORDER_PLACED", "CONFIRMED", "ASSIGNED_TO_MOTHER"].includes(order.status)) await restoreUnpreparedCapacity(tx, order.items);
      await tx.orderEvent.create({ data: { orderId: order.id, status: "CANCELLED", detail: "Automatically cancelled after a two-hour delay. Paustik Pay refund ₹"+credit.toFixed(2)+(sourceRefund?" and original payment method refund queued.":reviewRequired?" and provider refund needs reconciliation.":".")+" No cancellation fee." } });
      await tx.cancellationRequest.create({ data: { userId: order.customerId, orderId: order.id, subscriptionId: order.subscriptionId, status: "APPROVED", refundAmount: credit + sourceRefund, decidedAt: now, ruleSnapshot: { reason: "DELIVERY_OVERDUE", overdueMinutes: OVERDUE_AFTER_MINUTES, operationFeeINR: 0, mode: sourceRefund ? "original-payment-method" : "wallet-credit", providerReviewRequired:reviewRequired } } });
      if (order.subscriptionId && !await tx.order.count({ where: { subscriptionId: order.subscriptionId, status: { not: "CANCELLED" } } })) await tx.subscription.update({ where: { id: order.subscriptionId }, data: { status: "CANCELLED", cancelledAt: now } });
      if (order.subscriptionId) await closeFinishedMealPlans(tx, now, order.subscriptionId);
      const recipients = new Set([order.customerId, order.mother.userId, ...(order.delivery?.agent ? [order.delivery.agent.userId] : [])]);
      await tx.notification.createMany({ data: [...recipients].map(userId => ({ userId, title: "Order cancelled after delivery delay", body: order.orderNumber+" exceeded its scheduled delivery by two hours. "+(credit && userId===order.customerId?"₹"+credit.toFixed(2)+" returned to your Paustik wallet. ":"")+(sourceRefund?"Refund to the original payment method queued.":reviewRequired?"Paustik will review the original payment for refund.":""), kind: "ORDER", entityId: order.id })) });
      return true;
    });
    if (changed) cancelled.push(candidate.id);
  }
  if (cancelled.length) scheduleEntityPush(cancelled);
  return { cancelled: cancelled.length, checked: candidates.length };
}
