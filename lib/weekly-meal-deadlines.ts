import {isCashOrder,isQrPlan} from "./cod";
import {requiresFullPlanPayment} from "./full-plan-payment";
import {reservationDeadline,serviceDay,unpaidCutoff} from "./meal-dispatch-day";
import { closeFinishedMealPlans } from "@/lib/meal-plan-lifecycle";
import type { Prisma } from "@/app/generated/prisma/client";
import { lockWallet } from "@/lib/marketplace-rules";
import { prisma } from "@/lib/prisma";
import { restoreUnpreparedCapacity } from "@/lib/restore-capacity";
import { sendPendingPush } from "@/lib/web-push";
import { WEEKLY_PAYMENT_LEAD_HOURS } from "@/lib/weekly-meal-schedule";

const activeReservation = {
  status: { in: ["ORDER_PLACED", "CONFIRMED", "ASSIGNED_TO_MOTHER"] },
  paymentStatus: { in: ["PENDING", "AUTHORIZED"] },
} satisfies Prisma.OrderWhereInput;
function due(now:Date):Prisma.OrderWhereInput{
 return {AND:[{OR:[{weeklyPaymentDueAt:{lte:now}},{policySnapshot:{path:["planPaymentDeadline"],lte:now.toISOString()}},{policySnapshot:{path:["groupPaymentDeadline"],lte:now.toISOString()}},{orderedAt:{lte:unpaidCutoff(now)},policySnapshot:{path:["reservationMinutes"],equals:120}}]},{
   payments:{none:{status:{in:["CAPTURED","PARTIALLY_REFUNDED","REFUNDED"]}}},bulkDeliveryRequest:null,
   orderNumber:{not:{startsWith:"TEST-LIFE-"}},
   OR:[{productRequest:null,OR:[{subscriptionId:{not:null}},{orderNumber:{startsWith:"PS-"}}]},{orderNumber:{startsWith:"PP-"},policySnapshot:{path:["groupedCheckout"],equals:true}}]
 }]};
}
const deadlineText = (date: Date) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }).format(date) + " IST";

// Call while holding the customer's wallet lock, including when a gateway receipt arrives late.
export async function expireWeeklyMeal(tx: Prisma.TransactionClient, orderId: string, now: Date, forceFullPlan=false,serviceCredit=0) {
  const eligibility:Prisma.OrderWhereInput=forceFullPlan?{subscriptionId:{not:null},policySnapshot:{path:["fullPlanPaymentVersion"],equals:1},payments:{none:{status:{in:["CAPTURED","PARTIALLY_REFUNDED","REFUNDED"]}}}}:due(now);
  const order = await tx.order.findFirst({
    where: { id: orderId, ...activeReservation, ...eligibility },
    include: { items: true, mother: { select: { userId: true } } },
  });
  if (!order || isQrPlan(order)) return false;
  const changed = await tx.order.updateMany({ where: { id: orderId, ...activeReservation, ...eligibility }, data: { status: "CANCELLED" } });
  if (!changed.count) return false;
  if(order.policySnapshot&&typeof order.policySnapshot==="object"&&"kind" in order.policySnapshot&&order.policySnapshot.kind==="PRODUCT"&&requiresFullPlanPayment(order.policySnapshot))await tx.productRequest.updateMany({where:{orderId,status:"BOOKING_PENDING"},data:{status:"CANCELLED",version:{increment:1}}});
  const walletDebit = (await tx.walletLedgerEntry.aggregate({
    where: { orderId, userId: order.customerId, direction: "DEBIT" }, _sum: { amount: true },
  }))._sum.amount;
  const returned=Number(walletDebit??0)+serviceCredit;
  if(serviceCredit&&Math.round(returned*100)>Math.round(Number(order.totalAmount)*100))throw Error("PAYMENT_REVIEW_REQUIRED");
  if (returned>0) {
    const reference = "weekly-deadline:" + orderId;
    await tx.walletLedgerEntry.create({ data: {
      orderId, userId: order.customerId, subscriptionId: order.subscriptionId, direction: "CREDIT",
      amount: returned, reference, description: serviceCredit?"Order unavailable. Payment returned to Paustik Pay.":"Payment reservation expired; wallet contribution returned",
    } });
    await tx.paymentLedgerEntry.create({ data: {
      orderId, category: "REFUND", amount: returned, currency: order.currency, reference,
      metadata: { mode: "wallet-credit", reason: serviceCredit?"UNAVAILABLE":"WEEKLY_PAYMENT_DEADLINE" },
    } });
  }
  await tx.payment.updateMany({
    where: { orderId, status: "PENDING", provider: {in:["not_configured","cash_on_delivery"]}, weeklyPaymentId: null },
    data: { status: "FAILED" },
  });
  await tx.delivery.updateMany({
    where: { orderId, pickupAt: null, status: { in: ["ASSIGNED", "ACCEPTED", "GOING_TO_PICKUP"] } },
    data: { status: "CANCELLED", handoverNonce: null, failureReason: "Weekly payment deadline passed" },
  });
  if (order.scheduledFor.getTime() >= now.getTime() + 30 * 60_000) await restoreUnpreparedCapacity(tx, order.items, Boolean(order.subscriptionId));
  await tx.cancellationRequest.create({ data: {
    userId: order.customerId, orderId, subscriptionId: order.subscriptionId, status: "APPROVED",
    refundAmount: returned, decidedAt: now, ruleSnapshot: { reason: serviceCredit?"UNAVAILABLE":"WEEKLY_PAYMENT_DEADLINE", operationFeeINR: 0 },
  } });
  await tx.orderEvent.create({ data: { orderId, status: "CANCELLED", detail: serviceCredit?"Unavailable. Payment returned to Paustik Pay.":"Payment was not confirmed by the meal deadline." } });
  if (order.subscriptionId && !(await tx.order.count({ where: { subscriptionId: order.subscriptionId, status: { not: "CANCELLED" } } }))) {
    await tx.subscription.update({ where: { id: order.subscriptionId }, data: { status: "CANCELLED", cancelledAt: now } });
  }
  if (order.subscriptionId) await closeFinishedMealPlans(tx, now, order.subscriptionId);
  await tx.notification.createMany({ data: [
    { userId: order.customerId, entityId: orderId, kind: "ORDER", emailPending:false,title: serviceCredit?"Refund credited to Paustik Pay":order.subscriptionId?"Weekly meal reservation expired":"Meal reservation expired", body: serviceCredit?order.orderNumber+" unavailable. Paustik Pay credited INR "+returned.toFixed(2):"Payment was not confirmed by the deadline for " + order.orderNumber + (requiresFullPlanPayment(order.policySnapshot)?". Your unpaid subscription reservation is cancelled.":". Other meal days are unchanged.") },
    
  ] });
  return true;
}

export async function processWeeklyMealDeadlines(now = new Date(), customerId?: string, expiryOnly=false) {
  const candidates = await prisma.order.findMany({
    where: { ...activeReservation, customerId, ...due(now), orderNumber: { not: { startsWith: "TEST-LIFE-" } } },
    select: { id: true, customerId: true, subscriptionId:true, policySnapshot:true, mother: { select: { userId: true } } }, orderBy: { weeklyPaymentDueAt: "asc" }, take: 75,
  });
  const recipients = new Set<string>();
  let expired = 0;
  for (const candidate of candidates) {
    const changed = await prisma.$transaction(async tx => {
      await lockWallet(tx, candidate.customerId);
      if(candidate.subscriptionId&&requiresFullPlanPayment(candidate.policySnapshot)){
        const group=await tx.order.findMany({where:{subscriptionId:candidate.subscriptionId,...activeReservation,...due(now)},select:{id:true}});
        let count=0;for(const row of group)if(await expireWeeklyMeal(tx,row.id,now))count++;
        return count;
      }
      return Number(await expireWeeklyMeal(tx, candidate.id, now));
    });
    if (changed) {
      expired+=changed;
      recipients.add(candidate.customerId);
      // Unpaid reservations generate a customer notice only.
    }
  }

  if (!customerId && !expiryOnly) {
    // Reuse the expiry policy and worker. Only notify actual expiring orders,
    // never unsubmitted drafts or an already authorized provider payment.
    const cutoff=new Date(now.getTime()+60*60_000);
    // Pending kitchen requests have no orders yet. Their existing expiry is authoritative.
    // expiresAt excludes closed requests from listing, acceptance and payment without rewriting their history.
    const pending=await prisma.mealBooking.findMany({where:{status:{in:["REQUESTED","ACCEPTED"]},expiresAt:{gt:now,lte:cutoff},selection:{path:["mode"],equals:"prepaid"}},orderBy:{expiresAt:"asc"},take:75,select:{id:true,customerId:true}});
    for(const request of pending){
      const sent=await prisma.$transaction(async tx=>{
        await lockWallet(tx,request.customerId);
        const current=await tx.mealBooking.findFirst({where:{id:request.id,customerId:request.customerId,status:{in:["REQUESTED","ACCEPTED"]},expiresAt:{gt:now,lte:cutoff}},select:{expiresAt:true}});
        if(!current)return false;
        const notice={userId:request.customerId,kind:"PAYMENT",entityId:request.id,title:"Payment deadline approaching"};
        if(await tx.notification.findFirst({where:notice,select:{id:true}}))return false;
        await tx.notification.create({data:{...notice,emailPending:false,body:"Pay from your cart by "+deadlineText(current.expiresAt)+". Unpaid requests expire automatically."}});
        return true;
      });
      if(sent)recipients.add(request.customerId);
    }
    const soon={...activeReservation,...due(cutoff),paymentStatus:"PENDING" as const,
      orderNumber:{not:{startsWith:"TEST-LIFE-"}}};
    const expiring=await prisma.order.findMany({where:soon,select:{id:true,customerId:true},orderBy:{orderedAt:"asc"},take:75});
    for(const item of expiring){
      const sent=await prisma.$transaction(async tx=>{
        await lockWallet(tx,item.customerId);
        const row=await tx.order.findFirst({where:{...soon,id:item.id,customerId:item.customerId},
          select:{orderedAt:true,weeklyPaymentDueAt:true,policySnapshot:true,subscriptionId:true,
            payments:{where:{status:"AUTHORIZED"},select:{id:true},take:1}}});
        if(!row||isCashOrder(row.policySnapshot)||row.payments.length)return false;
        const end=reservationDeadline(row);
        if(!end||end<=now||end>cutoff)return false;
        const full=row.subscriptionId&&requiresFullPlanPayment(row.policySnapshot);
        const notice={userId:item.customerId,kind:"PAYMENT",entityId:full?row.subscriptionId!:item.id,title:"Payment deadline approaching"};
        if(await tx.notification.findFirst({where:notice,select:{id:true}}))return false;
        await tx.notification.create({data:{...notice,emailPending:false,body:"Check your cart by "+deadlineText(end)+". Unpaid items expire then. If you already paid, check the payment status before retrying."}});
        return true;
      });
      if(sent)recipients.add(item.customerId);
    }
    const fourHours = WEEKLY_PAYMENT_LEAD_HOURS * 3_600_000;
    const cookingSoon = await prisma.order.findMany({
      where: {
        status: { in: ["ORDER_PLACED", "CONFIRMED", "ASSIGNED_TO_MOTHER"] },
        paymentStatus: "CAPTURED", orderNumber: { not: { startsWith: "TEST-LIFE-" } },
        scheduledFor:serviceDay(now.getTime()),weeklyPaymentDueAt: { gt: new Date(now.getTime()-fourHours), lte: new Date(now.getTime()-fourHours+30*60_000) },
      },
      select: { id: true, customerId: true, mother: { select: { userId: true } } }, take: 75,
    });
    for (const candidate of cookingSoon) {
      const userId = candidate.mother.userId;
      const shouldNotify = await prisma.$transaction(async tx => {
        await lockWallet(tx, candidate.customerId);
        const order = await tx.order.findFirst({
          where: { id: candidate.id, paymentStatus: "CAPTURED", status: { in: ["ORDER_PLACED", "CONFIRMED", "ASSIGNED_TO_MOTHER"] } },
          select: { weeklyPaymentDueAt: true, orderNumber: true },
        });
        if (!order?.weeklyPaymentDueAt) return false;
        const notification = { userId, entityId: candidate.id, kind: "ORDER", title: "Paid weekly meal due for cooking" };
        const existing = await tx.notification.findFirst({ where: notification, select: { readAt: true } });
        if (existing) return existing.readAt === null;
        await tx.notification.create({ data: {
          ...notification, emailPending: false,
          body: order.orderNumber + " is paid. Cooking is planned for " + deadlineText(new Date(order.weeklyPaymentDueAt.getTime()+fourHours)) + ".",
        } });
        return true;
      });
      if (shouldNotify) recipients.add(userId);
    }
  }
  if (recipients.size) {
    await sendPendingPush([...recipients]).catch(() => console.error("Paustik could not send weekly payment notifications."));
  }
  return expired;
}
