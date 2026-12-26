import {planWindow} from "./plan-alerts";
import {scheduleCourierOffers} from "./courier-offers";
import { closeFinishedMealPlans } from "@/lib/meal-plan-lifecycle";
import type { Prisma } from "@/app/generated/prisma/client";
import { lockWallet } from "@/lib/marketplace-rules";
import { prisma } from "@/lib/prisma";
import { restoreUnpreparedCapacity } from "@/lib/restore-capacity";
import { sendPendingPush } from "@/lib/web-push";
import { weeklyPaymentExpired } from "@/lib/weekly-meal-schedule";

const activeReservation = {
  status: { in: ["ORDER_PLACED", "CONFIRMED", "ASSIGNED_TO_MOTHER"] },
  paymentStatus: { in: ["PENDING", "AUTHORIZED"] },
} satisfies Prisma.OrderWhereInput;
const deadlineReminder = "Pay to keep your weekly meal";
const deadlineText = (date: Date) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }).format(date) + " IST";

// Call while holding the customer's wallet lock, including when a gateway receipt arrives late.
export async function expireWeeklyMeal(tx: Prisma.TransactionClient, orderId: string, now: Date) {
  const order = await tx.order.findFirst({
    where: { id: orderId, ...activeReservation, weeklyPaymentDueAt: { lte: now } },
    include: { items: true, mother: { select: { userId: true } } },
  });
  if (!order) return false;
  const changed = await tx.order.updateMany({ where: { id: orderId, ...activeReservation }, data: { status: "CANCELLED" } });
  if (!changed.count) return false;
  const walletDebit = (await tx.walletLedgerEntry.aggregate({
    where: { orderId, userId: order.customerId, direction: "DEBIT" }, _sum: { amount: true },
  }))._sum.amount;
  if (walletDebit?.gt(0)) {
    const reference = "weekly-deadline:" + orderId;
    await tx.walletLedgerEntry.create({ data: {
      orderId, userId: order.customerId, subscriptionId: order.subscriptionId, direction: "CREDIT",
      amount: walletDebit, reference, description: "Weekly payment deadline passed; wallet contribution returned",
    } });
    await tx.paymentLedgerEntry.create({ data: {
      orderId, category: "REFUND", amount: walletDebit, currency: order.currency, reference,
      metadata: { mode: "wallet-credit", reason: "WEEKLY_PAYMENT_DEADLINE" },
    } });
  }
  await tx.payment.updateMany({
    where: { orderId, status: "PENDING", provider: "not_configured", weeklyPaymentId: null },
    data: { status: "FAILED" },
  });
  await tx.delivery.updateMany({
    where: { orderId, pickupAt: null, status: { in: ["ASSIGNED", "ACCEPTED", "GOING_TO_PICKUP"] } },
    data: { status: "CANCELLED", handoverNonce: null, failureReason: "Weekly payment deadline passed" },
  });
  if (order.scheduledFor.getTime() >= now.getTime() + 30 * 60_000) await restoreUnpreparedCapacity(tx, order.items, true);
  await tx.cancellationRequest.create({ data: {
    userId: order.customerId, orderId, subscriptionId: order.subscriptionId, status: "APPROVED",
    refundAmount: walletDebit ?? 0, decidedAt: now, ruleSnapshot: { reason: "WEEKLY_PAYMENT_DEADLINE", operationFeeINR: 0 },
  } });
  await tx.orderEvent.create({ data: { orderId, status: "CANCELLED", detail: "Payment was not confirmed by the weekly meal deadline." } });
  if (order.subscriptionId && !(await tx.order.count({ where: { subscriptionId: order.subscriptionId, status: { not: "CANCELLED" } } }))) {
    await tx.subscription.update({ where: { id: order.subscriptionId }, data: { status: "CANCELLED", cancelledAt: now } });
  }
  if (order.subscriptionId) await closeFinishedMealPlans(tx, now, order.subscriptionId);
  await tx.notification.createMany({ data: [
    { userId: order.customerId, entityId: orderId, kind: "ORDER", title: "Weekly meal reservation expired", body: "Payment was not confirmed by the deadline for " + order.orderNumber + ". Other meal days are unchanged." },
  ] });
  return true;
}

export async function processWeeklyMealDeadlines(now = new Date(), customerId?: string) {
  const candidates = await prisma.order.findMany({
    where: { ...activeReservation, customerId, weeklyPaymentDueAt: { lte: now }, orderNumber: { not: { startsWith: "TEST-LIFE-" } } },
    select: { id: true, customerId: true, mother: { select: { userId: true } } }, orderBy: { weeklyPaymentDueAt: "asc" }, take: 75,
  });
  const recipients = new Set<string>();
  let expired = 0;
  for (const candidate of candidates) {
    const changed = await prisma.$transaction(async tx => {
      await lockWallet(tx, candidate.customerId);
      return expireWeeklyMeal(tx, candidate.id, now);
    });
    if (changed) {
      expired++;
      recipients.add(candidate.customerId);
    }
  }

  if (!customerId) {
    const reminders = await prisma.order.findMany({
      where: {
        ...activeReservation, weeklyPaymentDueAt: { gt: now, lte: new Date(now.getTime() + 60 * 60_000) },
        orderNumber: { not: { startsWith: "TEST-LIFE-" } },
      },
      select: { id: true, customerId: true }, orderBy: { weeklyPaymentDueAt: "asc" }, take: 75,
    });
    for (const candidate of reminders) {
      const shouldNotify = await prisma.$transaction(async tx => {
        await lockWallet(tx, candidate.customerId);
        const order = await tx.order.findFirst({ where: { id: candidate.id, ...activeReservation }, select: { weeklyPaymentDueAt: true, orderNumber: true, scheduledFor:true } });
        if (!order?.weeklyPaymentDueAt || weeklyPaymentExpired(order.weeklyPaymentDueAt, now)) return false;
        const notification = { userId: candidate.customerId, entityId: candidate.id, kind: "PAYMENT", title: deadlineReminder };
        const existing = await tx.notification.findFirst({ where: notification, select: { readAt: true } });
        if (existing) return existing.readAt === null;
        await tx.notification.create({ data: {
          ...notification, emailPending: false,
          body: "Pay for your "+deadlineText(order.scheduledFor)+" meal in Orders by "+deadlineText(order.weeklyPaymentDueAt)+". Otherwise only this meal will be cancelled.",
        } });
        return true;
      });
      if (shouldNotify) recipients.add(candidate.customerId);
    }
    const window=planWindow(now);
    const due = await prisma.order.findMany({
      where:{subscriptionId:{not:null},paymentStatus:"CAPTURED",orderNumber:{not:{startsWith:"TEST-LIFE-"}},
        status:{in:["ORDER_PLACED","CONFIRMED","ASSIGNED_TO_MOTHER","PREPARING","READY_FOR_PICKUP","DELIVERY_ASSIGNED"]},
        scheduledFor:{...window,gt:now},customer:{status:"ACTIVE",email:{not:{endsWith:"@paustik.invalid"}}}},
      select:{id:true,customerId:true,policySnapshot:true,mother:{select:{userId:true}},delivery:{select:{agentId:true}}},
      orderBy:{scheduledFor:"asc"},
    });
    const offers=due.filter(day=>!day.delivery?.agentId && !(day.policySnapshot&&typeof day.policySnapshot==="object"&&"testRecord" in day.policySnapshot&&day.policySnapshot.testRecord===true)).map(day=>day.id);
    if(offers.length)scheduleCourierOffers(offers);
    for(const day of due){
      const userId=day.mother.userId;
      const sent=await prisma.$transaction(async tx=>{
        await lockWallet(tx,day.customerId);
        const order=await tx.order.findFirst({
          where:{id:day.id,paymentStatus:"CAPTURED",scheduledFor:{...window,gt:now},
            status:{in:["ORDER_PLACED","CONFIRMED","ASSIGNED_TO_MOTHER"]},mother:{user:{status:"ACTIVE"}}},
          select:{scheduledFor:true,policySnapshot:true,items:{select:{mealName:true,quantity:true}}}
        });
        if(!order)return false;
        const snapshot=order.policySnapshot;
        if(snapshot&&typeof snapshot==="object"&&"testRecord" in snapshot&&snapshot.testRecord===true)return false;
        const cooking=snapshot&&typeof snapshot==="object"&&"cookingAt" in snapshot&&typeof snapshot.cookingAt==="string"?Date.parse(snapshot.cookingAt):NaN;
        const key={userId,entityId:day.id,kind:"ORDER",title:"Today's scheduled meal"};
        if(await tx.notification.findFirst({where:key,select:{id:true}}))return false;
        const start=Number.isFinite(cooking)&&cooking>now.getTime()?"Start cooking at "+deadlineText(new Date(cooking)):"Start cooking now";
        await tx.notification.create({data:{...key,emailPending:false,body:order.items.map(item=>item.quantity+" × "+item.mealName).join(", ")+". "+start+". Delivery: "+deadlineText(order.scheduledFor)+"."}});
        return true;
      });
      if(sent)recipients.add(userId);
    }
  }
  if (recipients.size) {
    await sendPendingPush([...recipients]).catch(() => console.error("Paustik could not send weekly payment notifications."));
  }
  return expired;
}
