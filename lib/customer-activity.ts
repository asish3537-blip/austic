import "server-only";
import {historyStatuses,orderPageSize,type HistoryFilter} from "./order-view";
import type { Prisma } from "@/app/generated/prisma/client";
import {prisma} from "@/lib/prisma";
const orderSelect = (customerId:string)=>({
        id: true,
        orderNumber: true,
        status: true,
        paymentStatus: true, policySnapshot:true, subscriptionId:true,
        payments: { where: { OR:[{status:"PENDING"},{sourceRefund:{isNot:null}}] }, select: { status:true,amount: true, weeklyPaymentId:true, idempotencyKey:true,sourceRefund:{select:{amountPaise:true,status:true,providerRefundId:true}} } },
        ledgerEntries:{where:{category:"REFUND"},select:{amount:true,metadata:true}},
        orderedAt: true,
        scheduledFor: true, weeklyPaymentDueAt: true,
        totalAmount: true, subtotal: true, deliveryFee: true, discountAmount: true, taxAmount: true,
        currency: true,
        kitchen: { select: { id:true, name: true } },
        items: { select: { mealName: true, quantity: true } },
        delivery: { select: { status: true, deliveredAt:true } },
        ratings: { where: { authorId: customerId }, select: { mealScore: true, deliveryScore: true, comment:true } },
      } satisfies Prisma.OrderSelect);
const terminal = ["DELIVERED", "CANCELLED", "FAILED"] as const;
const planSelect = {
  id: true, kitchenId: true, policySnapshot:true, preferences: true, status: true, startsAt: true, endsAt: true, nextRenewalAt: true,
  mealPlan: { select: { name: true, cadence: true, mealCount: true, price: true, currency: true } },
} as const;
async function customerPlans(customerId:string) {
  // Retain every active plan with pending fulfilment, even when a customer has
  // created more than four plans, and keep the latest four historical entries.
  const [active,recent] = await Promise.all([
    prisma.subscription.findMany({where:{customerId,status:"ACTIVE",orders:{some:{status:{notIn:[...terminal]}}}},orderBy:{createdAt:"desc"},select:planSelect}),
    prisma.subscription.findMany({where:{customerId},orderBy:{createdAt:"desc"},take:4,select:planSelect}),
  ]);
  return [...new Map([...active,...recent].map(plan=>[plan.id,plan])).values()].map(({preferences,...plan})=>({
    ...plan, manual: Boolean(preferences && typeof preferences === "object" && !Array.isArray(preferences) && preferences.renewal === "MANUAL"),
  }));
}
export async function loadCustomerActivity(customerId: string, page: number, productsOnly=false, filter:HistoryFilter="all") {
  // A Pantry fulfilment of a prepaid parent belongs to the consolidated order,
  // not a second checkout on the legacy purchases page.
  const scope:Prisma.OrderWhereInput=productsOnly?{productRequest:{isNot:null},subscriptionId:null}:{OR:[{productRequest:{is:null}},{subscriptionId:{not:null}}]};
  return Promise.all([
    prisma.order.findMany({
      where: { customerId,status:{in:historyStatuses(filter)},...scope },
      orderBy: filter==="delivered"?[{delivery:{deliveredAt:{sort:"desc",nulls:"last"}}},{scheduledFor:"desc"},{id:"desc"}]:[{ scheduledFor: "desc" }, { id: "desc" }],
      take: orderPageSize,
      skip: (page - 1) * orderPageSize,
      select: orderSelect(customerId),
    }),
    productsOnly ? Promise.resolve([]) : customerPlans(customerId),
    prisma.order.count({ where: { customerId,status:{in:historyStatuses(filter)},...scope } }),
    prisma.order.findMany({where:{customerId,status:{notIn:[...terminal]},...scope},orderBy:[{scheduledFor:"asc"},{id:"asc"}],select:orderSelect(customerId)}),
  ]);
}

