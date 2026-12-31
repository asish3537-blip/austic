import type { Prisma } from "@/app/generated/prisma/client";

export async function restoreUnpreparedCapacity(
  tx: Prisma.TransactionClient,
  items: { quantity: number; dietarySnapshot: unknown }[],
  releaseWeekly = false,
) {
  for (const item of items) {
    const raw = item.dietarySnapshot;
    const snapshot = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
    if (snapshot.pendingMealStock === true) continue;
    if (typeof snapshot.menuId === "string") {
      const single = snapshot.bookingStock==="stock"?false:snapshot.bookingStock==="released"?true:releaseWeekly || snapshot.releasedWeeklyServing === true;
      await tx.menu.updateMany({
        where: { id: snapshot.menuId },
        data: single ? { releasedSingleServings: { increment: item.quantity } } : { stockCount: { increment: item.quantity } },
      });
    }
    if (typeof snapshot.productId === "string") {
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"product:" + snapshot.productId},0))`;
      await tx.foodProduct.updateMany({ where: { id: snapshot.productId }, data: { stockCount: { increment: item.quantity } } });
    }
  }
}
