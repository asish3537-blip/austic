import type { Prisma } from "@/app/generated/prisma/client";

const terminal = ["DELIVERED", "CANCELLED", "FAILED"] as const;

// A manual one-week reservation is finished once all its meal days are terminal.
// Never close an empty, recurring, paused or already closed subscription.
export async function closeFinishedMealPlans(
  tx: Prisma.TransactionClient, now = new Date(), subscriptionId?: string,
) {
  const base = {
    id: subscriptionId,
    status: "ACTIVE",
    preferences: { path: ["renewal"], equals: "MANUAL" },
  } satisfies Prisma.SubscriptionWhereInput;
  const cancelled = await tx.subscription.updateMany({
    where: { ...base, orders: { some: {}, every: { status: "CANCELLED" } } },
    data: { status: "CANCELLED", cancelledAt: now },
  });
  const expired = await tx.subscription.updateMany({
    where: {
      ...base, orders: { some: {}, every: { status: { in: [...terminal] } } },
    },
    data: { status: "EXPIRED", nextRenewalAt: null },
  });
  return { cancelled: cancelled.count, expired: expired.count };
}
