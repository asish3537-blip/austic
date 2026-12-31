import type { PrismaClient } from "@/app/generated/prisma/client";

// Held tips are separate from the earnings eligible for manual payout.
export async function heldTips(db: Pick<PrismaClient,"kitchenTip"|"riderTipPayment">, userId: string, role: "MOTHER"|"DELIVERY_AGENT") {
  if (role === "MOTHER") {
    const result = await db.kitchenTip.aggregate({
      where: {
        beneficiaryId: userId, providerMode: "live", paymentStatus: "CAPTURED",
        disputedAt: null, refundRequestedAt: null, refundedPaise: 0,
        payoutStatus: { in: ["NONE", "REQUESTED", "CLAIMED"] },
      },
      _sum: { kitchenPaise: true },
    });
    return result._sum.kitchenPaise ?? 0;
  }
  const result = await db.riderTipPayment.aggregate({
    where: { riderId: userId, providerMode: "live", status: "CAPTURED_HELD", refundRequestedAt: null },
    _sum: { riderNetPaise: true },
  });
  return result._sum.riderNetPaise ?? 0;
}
