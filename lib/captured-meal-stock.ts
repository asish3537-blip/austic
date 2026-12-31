import type { Prisma, OrderItem } from "@/app/generated/prisma/client";

// The caller has verified the capture and locked the payer. Old items already held stock.
export async function allocateCapturedMeals(tx: Prisma.TransactionClient, items: OrderItem[]) {
  const demand = new Map<string, {stock: number; released: number; meal: string; date: string; time: string}>();
  const snapshots = new Map<string, Prisma.JsonObject>();
  for (const item of items) {
    const s = item.dietarySnapshot;
    if (!s || typeof s !== "object" || Array.isArray(s) || s.pendingMealStock !== true) continue;
    if (typeof s.menuId !== "string" || typeof s.stockDate !== "string" || typeof s.stockTime !== "string"
        || !["stock","released"].includes(String(s.bookingStock)) || item.quantity <= 0) return false;
    const d = demand.get(s.menuId) ?? {stock:0, released:0, meal:item.mealId, date:s.stockDate, time:s.stockTime};
    if (d.meal !== item.mealId || d.date !== s.stockDate || d.time !== s.stockTime) return false;
    d[s.bookingStock === "stock" ? "stock" : "released"] += item.quantity;
    demand.set(s.menuId,d);
    snapshots.set(item.id,s);
  }
  // Lock in a consistent order and check every line before decrementing any of them.
  for (const id of [...demand.keys()].sort()) {
    const d = demand.get(id)!;
    await tx.$queryRaw`SELECT id FROM paustik_marketplace.menus WHERE id=${id}::uuid FOR UPDATE`;
    const available = await tx.menu.findFirst({
      where:{id,mealId:d.meal,serviceDate:new Date(d.date),deliveryTime:d.time,isAvailable:true,
        meal:{isAvailable:true},cycle:{status:"PUBLISHED"},stockCount:{gte:d.stock},releasedSingleServings:{gte:d.released}},
      select:{id:true}
    });
    if (!available) return false;
  }
  for (const [id,d] of demand) {
    await tx.menu.update({where:{id},data:{stockCount:{decrement:d.stock},releasedSingleServings:{decrement:d.released}}});
  }
  for (const [id,s] of snapshots) {
    await tx.orderItem.update({where:{id},data:{dietarySnapshot:{...s,pendingMealStock:false}}});
  }
  return true;
}
