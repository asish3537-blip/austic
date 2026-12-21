import "server-only";
import { prisma } from "@/lib/prisma";
import type { PlanRenewalDay } from "./plan-renewal";

const indiaDate = (when: Date) => new Date(when.getTime() + 330 * 60_000).toISOString().slice(0, 10);

export async function loadCustomerPlanRenewal(customerId: string, kitchenId: string, planId: string) {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(planId)) return null;
  const plan = await prisma.subscription.findFirst({
    where: { id: planId, customerId, kitchenId, status: { in: ["EXPIRED", "CANCELLED"] } },
    select: { orders: {
      orderBy: { scheduledFor: "asc" }, take: 8,
      select: {
        scheduledFor: true,
        address: { select: { id: true, userId: true, latitude: true, longitude: true } },
        items: { select: { mealName: true, mealId: true, quantity: true, dietarySnapshot: true } },
      },
    } },
  });
  if (!plan || plan.orders.length < 3 || plan.orders.length > 7) return null;
  const first = plan.orders[0];
  const quantity = first.items[0]?.quantity;
  if (!quantity || quantity > 6 || !plan.orders.every(order => order.items.length === 1 && order.items[0].quantity === quantity)) return null;
  const periods = new Set(plan.orders.map(({ items: [item] }) => {
    const snapshot = item.dietarySnapshot;
    return snapshot && typeof snapshot === "object" && !Array.isArray(snapshot) ? snapshot.mealPeriod ?? "LUNCH" : "LUNCH";
  }));
  const [period] = periods;
  if (periods.size !== 1 || (period !== "BREAKFAST" && period !== "LUNCH" && period !== "DINNER")) return null;
  const days: PlanRenewalDay[] = plan.orders.map(({ scheduledFor, items: [item] }) => ({
    day: indiaDate(scheduledFor), mealId: item.mealId, name: item.mealName,
  }));
  const { address } = first;
  const addressId = address.userId === customerId && address.latitude !== null && address.longitude !== null
    && plan.orders.every(order => order.address.id === address.id) ? address.id : undefined;
  return { period, quantity, days, addressId };
}
