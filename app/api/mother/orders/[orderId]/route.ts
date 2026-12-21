import { closeFinishedMealPlans } from "@/lib/meal-plan-lifecycle";
import { queueFullWeeklyRefund } from "@/lib/order-source-refund";
import {isCashOrder,cancelCash} from "@/lib/cod";
import {paymentBlocksPreparation} from "@/lib/order-preparation";
import {restoreUnpreparedCapacity} from "@/lib/restore-capacity";
import { scheduleCourierOffers } from "@/lib/courier-offers";
import { scheduleEntityPush } from "@/lib/web-push";
import { NextResponse } from "next/server";
import { z } from "zod";
import { randomBytes } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin, serviceUnavailable } from "@/lib/http";
import { lockWallet } from "@/lib/marketplace-rules";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
const statusSchema = z.object({ status: z.enum(["CONFIRMED", "PREPARING", "READY_FOR_PICKUP", "CANCELLED"]), reason:z.enum(["PAYMENT_PENDING","KITCHEN_ISSUE","EMERGENCY","INGREDIENTS","OTHER"]).optional(), note:z.string().trim().max(240).optional() });

export async function PATCH(request: Request, context: { params: Promise<{ orderId: string }> }) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const user = await getCurrentUser();
  if (!user || user.role !== "MOTHER" || user.status !== "ACTIVE") return NextResponse.json({ error: "An active mother account is required." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Choose the next order status." }, { status: 400 }); }
  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid order action." }, { status: 400 });
  if(parsed.data.status==="CANCELLED"&&(!parsed.data.reason||(parsed.data.reason==="OTHER"&&(parsed.data.note??"").length<10)))return NextResponse.json({error:"Choose a cancellation reason; explain Other."},{status:400});
  const { orderId } = await context.params;
  try {
    const mother = await prisma.motherProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
    if (!mother) return NextResponse.json({ error: "Mother profile not found." }, { status: 404 });
    const order = await prisma.order.findFirst({ where: { id: orderId, motherId: mother.id }, include: { customer: { select: { id: true } }, items: true } });
    if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    if(!isCashOrder(order.policySnapshot)&&paymentBlocksPreparation(parsed.data.status,order.paymentStatus))return NextResponse.json({error:"Payment is still pending. Start preparation after payment confirmation."},{status:409});
    const transitions: Record<string, string[]> = {
      ORDER_PLACED: ["CONFIRMED", "CANCELLED"],
      CONFIRMED: ["PREPARING", "CANCELLED"],
      PREPARING: ["READY_FOR_PICKUP", "CANCELLED"],
      READY_FOR_PICKUP:["CANCELLED"],
      DELIVERY_ASSIGNED:["CANCELLED"],
    };
    if (!transitions[order.status]?.includes(parsed.data.status)) {
      return NextResponse.json({ error: "That order can no longer move to the selected status." }, { status: 409 });
    }
    const updated = await prisma.$transaction(async (tx) => {
      await lockWallet(tx, order.customerId);
      const live = await tx.order.findUniqueOrThrow({ where: { id: order.id }, include: { payments: { include: { weeklyPayment: true } } } });
      if (!transitions[live.status]?.includes(parsed.data.status)) throw new Error("ORDER_CHANGED");
      if((live.weeklyPaymentDueAt || !isCashOrder(live.policySnapshot))&&paymentBlocksPreparation(parsed.data.status,live.paymentStatus))throw new Error("ORDER_CHANGED");
      if(parsed.data.status==="CANCELLED"){const delivery=await tx.delivery.findUnique({where:{orderId:order.id}});if(delivery?.pickupAt||delivery&&["PICKED_UP","OUT_FOR_DELIVERY","DELIVERED"].includes(delivery.status))throw new Error("ORDER_CHANGED");}
      let kitchenWalletRefund=0;
      let weeklyRefund=0;
      if (parsed.data.status === "CANCELLED") {
        if(["ORDER_PLACED","CONFIRMED"].includes(live.status))await restoreUnpreparedCapacity(tx,order.items,Boolean(live.subscriptionId));
        const spent=Number((await tx.walletLedgerEntry.aggregate({where:{orderId:order.id,direction:"DEBIT"},_sum:{amount:true}}))._sum.amount??0);
        const weekly = live.payments.find(p => p.weeklyPayment && p.status === "CAPTURED");
        if (weekly) {
          await queueFullWeeklyRefund(tx, weekly);
          weeklyRefund = Number(weekly.amount);
        }
        kitchenWalletRefund=Math.min(Number(live.totalAmount),spent+live.payments.filter(p=>!p.weeklyPayment && p.status==="CAPTURED").reduce((sum,p)=>sum+Number(p.amount),0));
        if(kitchenWalletRefund>0)await tx.walletLedgerEntry.create({data:{userId:order.customerId,orderId:order.id,direction:"CREDIT",amount:kitchenWalletRefund,reference:"kitchen-cancel:"+order.id,description:"Kitchen cancelled; full wallet spend returned, no customer processing fee"}});
      }
      const next = await tx.order.update({ where: { id: order.id }, data: { status: parsed.data.status, ...(kitchenWalletRefund>0?{paymentStatus:"REFUNDED"}:{}) } });
      if(parsed.data.status==="CANCELLED"){const assigned=await tx.delivery.findUnique({where:{orderId:order.id},select:{agent:{select:{userId:true}}}});if(assigned?.agent)await tx.notification.create({data:{userId:assigned.agent.userId,entityId:order.id,kind:"DELIVERY",title:"Order cancelled by kitchen",body:order.orderNumber+" · Do not collect this order."}});await tx.delivery.updateMany({where:{orderId:order.id,status:{in:["ASSIGNED","ACCEPTED","GOING_TO_PICKUP"]},pickupAt:null},data:{status:"CANCELLED",handoverNonce:null}});await tx.cancellationRequest.create({data:{userId:order.customerId,orderId:order.id,subscriptionId:live.subscriptionId,status:"APPROVED",refundAmount:kitchenWalletRefund+weeklyRefund,decidedAt:new Date(),ruleSnapshot:{reason:parsed.data.reason,note:parsed.data.note??"",operationFeeINR:0,mode:weeklyRefund?"original-payment-method":"wallet-credit"}}});if(kitchenWalletRefund>0)await tx.paymentLedgerEntry.create({data:{orderId:order.id,category:"REFUND",amount:kitchenWalletRefund,currency:live.currency,reference:"kitchen-cancellation:"+order.id,metadata:{mode:"wallet-credit"}}});}
      await tx.orderEvent.create({ data: { orderId: order.id, actorUserId: user.id, status: parsed.data.status, detail: (parsed.data.status==="CANCELLED"?"Kitchen cancelled: "+parsed.data.reason+(parsed.data.note?" · "+parsed.data.note:""):"Kitchen updated order status.")+(kitchenWalletRefund>0?" Full wallet credit ₹"+kitchenWalletRefund.toFixed(2)+" returned without a customer fee.":"") } });
      if(parsed.data.status==="CANCELLED" && live.subscriptionId) await closeFinishedMealPlans(tx, new Date(), live.subscriptionId);
      if(parsed.data.status==="CANCELLED" && isCashOrder(live.policySnapshot)) await cancelCash(tx,order.id);
      if(parsed.data.status==="CANCELLED")await tx.payment.updateMany({where:{orderId:order.id,status:"PENDING",provider:"not_configured"},data:{status:"FAILED"}});
      if (parsed.data.status === "READY_FOR_PICKUP") {
        await tx.delivery.upsert({
          where: { orderId: order.id },
          create: { orderId: order.id, status: "ASSIGNED", trackingReference: "PS-" + randomBytes(5).toString("hex").toUpperCase() },
          update: {},
        });
      }
      await tx.notification.create({
        data: { userId: order.customerId, title: "Order " + parsed.data.status.toLowerCase().replaceAll("_", " "), body: "Your kitchen updated order " + order.orderNumber + "." + (weeklyRefund ? " A refund to your original payment method has been queued." : ""), kind: "ORDER", entityId: order.id },
      });
      return next;
    });
    scheduleEntityPush([updated.id]);
    scheduleCourierOffers([updated.id]);
    return NextResponse.json({ updated: true, status: updated.status });
  } catch (error) {
    if (error instanceof Error && error.message === "PAYMENT_REVIEW_REQUIRED") return NextResponse.json({ error: "This order has a payment or an open checkout. Contact operations for cancellation and refund review." }, { status: 409 });
    if (error instanceof Error && error.message === "ORDER_CHANGED") return NextResponse.json({ error: "The order changed. Refresh the kitchen queue." }, { status: 409 });
    console.error("Paustik kitchen order update failed.", error instanceof Error ? error.name : "unknown error");
    return serviceUnavailable();
  }
}
