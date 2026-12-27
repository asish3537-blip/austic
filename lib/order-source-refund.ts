import type { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { lockWallet } from "@/lib/marketplace-rules";
import { razorpayConfig, razorpayRequest } from "@/lib/razorpay";
import { razorpayMode, readRazorpayOrderReference } from "@/lib/razorpay-order-reference";

type WeeklyAllocation = {
  id: string;
  amount: { mul(value: number): { toFixed(digits: number): string } };
  weeklyPayment: {
    providerOrderRef: string;
    providerPaymentId: string | null;
    amountPaise: number;
  } | null;
};

export async function queueFullWeeklyRefund(tx: Prisma.TransactionClient, payment: WeeklyAllocation) {
  const group = payment.weeklyPayment;
  if (!group?.providerPaymentId) throw new Error("Captured weekly payment is missing its provider receipt.");
  await tx.orderSourceRefund.upsert({
    where: { paymentId: payment.id },
    update: {},
    create: {
      paymentId: payment.id, providerOrderRef: group.providerOrderRef, providerPaymentId: group.providerPaymentId,
      capturedPaise: group.amountPaise, amountPaise: Number(payment.amount.mul(100).toFixed(0)),
    },
  });
}

/** Queue a full refund against the original capture, never an arbitrary account.
 * Unknown or legacy receipts are held for manual reconciliation. */
export async function queueFullSourceRefund(tx:Prisma.TransactionClient,payment:WeeklyAllocation & {provider:string;providerPaymentId:string|null;idempotencyKey:string|null}){
  const group=payment.weeklyPayment,reference=group?.providerOrderRef??payment.idempotencyKey,receipt=group?.providerPaymentId??payment.providerPaymentId;
  if(payment.provider!=="razorpay"||!reference||!(readRazorpayOrderReference(reference,"live")||readRazorpayOrderReference(reference,"test"))||!receipt||!/^pay_[A-Za-z0-9]+$/.test(receipt))return false;
  const amountPaise=Number(payment.amount.mul(100).toFixed(0)),capturedPaise=group?.amountPaise??amountPaise;
  if(!Number.isSafeInteger(amountPaise)||amountPaise<=0||amountPaise>capturedPaise)return false;
  const previous=await tx.orderSourceRefund.findUnique({where:{paymentId:payment.id}});
  if(previous)return previous.amountPaise===amountPaise&&previous.providerPaymentId===receipt&&previous.providerOrderRef===reference;
  await tx.orderSourceRefund.create({data:{paymentId:payment.id,providerOrderRef:reference,providerPaymentId:receipt,capturedPaise,amountPaise}});
  return true;
}

// Signed callbacks are only wake-ups for an already submitted refund.
// Never initiate a new provider refund from a webhook.
export async function checkRefundEvent(id:unknown,providerPaymentId:unknown){
  if(typeof id!=="string"||!/^rfnd_[A-Za-z0-9]+$/.test(id)||
    typeof providerPaymentId!=="string"||!/^pay_[A-Za-z0-9]+$/.test(providerPaymentId))throw Error("Invalid refund reference");
  const row=await prisma.orderSourceRefund.findUnique({where:{providerRefundId:id}});
  if(!row||row.status!=="PENDING")return;
  if(row.providerPaymentId!==providerPaymentId)throw Error("Refund payment mismatch");
  await reconcileOrderRefund(row.paymentId,id);
}

export async function reconcileOrderRefund(paymentId: string, eventId?:string) {
  const now = new Date();
  const claimed = await prisma.orderSourceRefund.updateMany({
    where: { paymentId, status: "PENDING", ...(eventId ? {providerRefundId:eventId} : {nextCheckAt:{lte:now}}) },
    data: { nextCheckAt: new Date(now.getTime() + 5 * 60_000) },
  });
  if (!claimed.count) return;
  const refund = await prisma.orderSourceRefund.findUniqueOrThrow({
    where: { paymentId }, include: { payment: { include: { order: true, weeklyPayment: true } } },
  });
  if(!refund.providerRefundId && await prisma.paymentLedgerEntry.findFirst({
    where:{orderId:refund.payment.orderId,reference:{startsWith:"dispute:"}},select:{id:true}
  }))throw new Error("Disputed payment requires manual review.");
  const config = razorpayConfig();
  const providerOrderId = config && readRazorpayOrderReference(refund.providerOrderRef, razorpayMode(config.id));
  if (!providerOrderId || !/^pay_[A-Za-z0-9]+$/.test(refund.providerPaymentId)) {
    throw new Error("Refund payment mode needs review.");
  }
  const path = "payments/" + refund.providerPaymentId;
  let remote;
  if(eventId && eventId!==refund.providerRefundId)throw Error("Refund reference changed");
  if (refund.providerRefundId) {
    remote = await razorpayRequest(path + "/refunds/" + refund.providerRefundId);
  } else {
    const captured = await razorpayRequest(path);
    if (captured.id !== refund.providerPaymentId || captured.order_id !== providerOrderId
      || captured.amount !== refund.capturedPaise || captured.currency !== "INR"
      || !["captured", "refunded"].includes(captured.status)) {
      throw new Error("Captured payment does not match the refund.");
    }
    // Check for an existing provider receipt before attempting any retry.
    const list = await razorpayRequest(path + "/refunds?count=100");
    if (!Array.isArray(list.items)) throw new Error("Refund history unavailable.");
    remote = list.items.find((item: {receipt?: string}) => item.receipt === paymentId);
    if (!remote) {
      if (captured.status !== "captured" || captured.captured !== true ||
          !Number.isSafeInteger(captured.amount_refunded) ||
          captured.amount_refunded + refund.amountPaise > refund.capturedPaise ||
          (!refund.payment.weeklyPaymentId && (captured.amount_refunded !== 0 || list.items.length > 0))) {
        throw new Error("Existing or insufficient provider payment needs refund review.");
      }
      // A payment row represents one delivery. Its UUID is stable across retries.
      try {
        remote = await razorpayRequest(path + "/refund", {
          amount: refund.amountPaise, speed: "normal", receipt: paymentId,
        }, "paustik-order-refund-" + paymentId);
      } catch (error) {
        const refunds = await razorpayRequest(path + "/refunds?count=100");
        remote = Array.isArray(refunds.items)
          ? refunds.items.find((item: {receipt?: string}) => item.receipt === paymentId)
          : undefined;
        if (!remote) throw error;
      }
    }
  }
  if ((refund.providerRefundId && remote.id!==refund.providerRefundId) || !/^rfnd_[A-Za-z0-9]+$/.test(remote.id) || remote.payment_id !== refund.providerPaymentId
    || remote.amount !== refund.amountPaise || remote.currency !== "INR" || remote.receipt !== paymentId
    || !["pending", "processed", "failed"].includes(remote.status)) {
    throw new Error("Razorpay refund response does not match the cancellation.");
  }
  if (remote.status !== "processed") {
    await prisma.orderSourceRefund.updateMany({
      where: { paymentId, status: "PENDING" },
      data: { providerRefundId: remote.id, status: remote.status === "failed" ? "FAILED" : "PENDING" },
    });
    return;
  }
  const order = refund.payment.order;
  const amount = refund.amountPaise / 100;
  await prisma.$transaction(async tx => {
    await lockWallet(tx, order.customerId);
    const updated = await tx.orderSourceRefund.updateMany({
      where: { paymentId, status: "PENDING" },
      data: { providerRefundId: remote.id, status: "PROCESSED" },
    });
    if (!updated.count) return;
    const wallet = await tx.walletLedgerEntry.aggregate({
      where: { reference: { in: ["cancel:" + order.id, "weekly-deadline:" + order.id, "kitchen-cancel:" + order.id, "overdue:" + order.id] } }, _sum: { amount: true },
    });
    const settledAmount = order.totalAmount.minus(amount).minus(wallet._sum.amount ?? 0);
    await tx.paymentLedgerEntry.create({ data: {
      paymentId, orderId: order.id, category: "REFUND", amount, currency: "INR",
      reference: "razorpay-refund:" + remote.id, metadata: { mode: "original-payment-method" },
    } });
    await tx.payment.update({ where: { id: paymentId }, data: {
      status: refund.payment.amount.eq(amount) ? "REFUNDED" : "PARTIALLY_REFUNDED", refundedAt: new Date(),
    } });
    if (!refund.payment.weeklyPayment?.supersededAt) await tx.order.update({ where: { id: order.id }, data: {
      paymentStatus: settledAmount.lte(0) ? "REFUNDED" : "PARTIALLY_REFUNDED",
    } });
    await tx.notification.create({ data: {
      userId: order.customerId, kind: "PAYMENT", entityId: order.id, title: "Razorpay refund processed",
      body: "Razorpay processed ₹" + amount.toFixed(2) + " to your original payment method.",
    } });
  });
}

export async function reconcilePendingOrderRefunds() {
  const pending = await prisma.orderSourceRefund.findMany({
    where: { status: "PENDING", nextCheckAt: { lte: new Date() } },
    orderBy: { nextCheckAt: "asc" }, take: 5, select: { paymentId: true },
  });
  return Promise.allSettled(pending.map(row => reconcileOrderRefund(row.paymentId)));
}
