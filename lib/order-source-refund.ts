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

export async function reconcileOrderRefund(paymentId: string) {
  const now = new Date();
  const claimed = await prisma.orderSourceRefund.updateMany({
    where: { paymentId, status: "PENDING", nextCheckAt: { lte: now } },
    data: { nextCheckAt: new Date(now.getTime() + 5 * 60_000) },
  });
  if (!claimed.count) return;
  const refund = await prisma.orderSourceRefund.findUniqueOrThrow({
    where: { paymentId }, include: { payment: { include: { order: true, weeklyPayment: true } } },
  });
  const config = razorpayConfig();
  const providerOrderId = config && readRazorpayOrderReference(refund.providerOrderRef, razorpayMode(config.id));
  if (!providerOrderId || !/^pay_[A-Za-z0-9]+$/.test(refund.providerPaymentId)) {
    throw new Error("Refund payment mode needs review.");
  }
  const path = "payments/" + refund.providerPaymentId;
  let remote;
  if (refund.providerRefundId) {
    remote = await razorpayRequest(path + "/refunds/" + refund.providerRefundId);
  } else {
    const captured = await razorpayRequest(path);
    if (captured.id !== refund.providerPaymentId || captured.order_id !== providerOrderId
      || captured.amount !== refund.capturedPaise || captured.currency !== "INR"
      || !["captured", "refunded"].includes(captured.status)) {
      throw new Error("Captured payment does not match the refund.");
    }
    // A payment row represents one delivery. Its UUID is stable across retries,
    // including a lost provider response after the refund has been created.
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
  if (!/^rfnd_[A-Za-z0-9]+$/.test(remote.id) || remote.payment_id !== refund.providerPaymentId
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
      where: { reference: { in: ["cancel:" + order.id, "weekly-deadline:" + order.id] } }, _sum: { amount: true },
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
