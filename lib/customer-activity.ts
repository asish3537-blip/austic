import "server-only";
import {historyStatuses,orderPageSize,type HistoryFilter} from "./order-view";
import { Prisma } from "@/app/generated/prisma/client";
import {prisma} from "@/lib/prisma";
const orderSelect = (customerId:string)=>({
        id: true,
        orderNumber: true,
        status: true,
        paymentStatus: true, policySnapshot:true, subscriptionId:true,
        payments: { where: { OR:[{status:"PENDING"},{sourceRefund:{isNot:null}}] }, select: { status:true,amount: true, provider:true,providerPaymentId:true,weeklyPaymentId:true, idempotencyKey:true,sourceRefund:{select:{amountPaise:true,status:true,providerRefundId:true}} } },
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
// Paginate by parent subscription (or independent order), not by individual
// delivery. The same plan cannot be split across pages. Only customer-scoped
// terminal rows are eligible; Prisma applies that scope again to the details.
async function historyPage(customerId:string,page:number,productsOnly:boolean,filter:HistoryFilter,scope:Prisma.OrderWhereInput){
  const statuses=historyStatuses(filter);
  const rows=await prisma.$queryRaw<{id:string|null;total:number}[]>`
    WITH groups AS (
      SELECT COALESCE(o.subscription_id,o.id) AS id,
             MAX(CASE WHEN o.status='DELIVERED' THEN COALESCE(d.delivered_at,o.scheduled_for) ELSE o.updated_at END) AS latest
      FROM paustik_marketplace.orders o
      LEFT JOIN paustik_marketplace.deliveries d ON d.order_id=o.id
      LEFT JOIN paustik_marketplace.product_requests pr ON pr.order_id=o.id
      WHERE o.customer_id=${customerId}::uuid AND o.status::text IN (${Prisma.join(statuses)})
        AND ${productsOnly?Prisma.sql`pr.id IS NOT NULL AND o.subscription_id IS NULL`:Prisma.sql`(pr.id IS NULL OR o.subscription_id IS NOT NULL)`}
      GROUP BY COALESCE(o.subscription_id,o.id)
    ), selected AS (
      SELECT id,latest FROM groups ORDER BY latest DESC,id DESC LIMIT ${orderPageSize} OFFSET ${(page-1)*orderPageSize}
    )
    SELECT selected.id,(SELECT COUNT(*)::int FROM groups) AS total FROM (SELECT 1) AS anchor
    LEFT JOIN selected ON TRUE ORDER BY selected.latest DESC,selected.id DESC
  `;
  const keys=rows.flatMap(row=>row.id?[row.id]:[]);
  const orderRows=keys.length?await prisma.order.findMany({
    where:{AND:[{customerId,status:{in:statuses}},scope,{OR:[{id:{in:keys},subscriptionId:null},{subscriptionId:{in:keys}}]}]},
    orderBy:[{scheduledFor:"asc"},{id:"asc"}],select:orderSelect(customerId),
  }):[];
  const rank=new Map(keys.map((id,i)=>[id,i]));
  orderRows.sort((a,b)=>(rank.get(a.subscriptionId??a.id)??Infinity)-(rank.get(b.subscriptionId??b.id)??Infinity));
  return {orders:orderRows,count:rows[0]?.total??0};
}
export async function loadCustomerActivity(customerId: string, page: number, productsOnly=false, filter:HistoryFilter="all",includeHistory=true) {
  // A Pantry fulfilment of a prepaid parent belongs to the consolidated order,
  // not a second checkout on the legacy purchases page.
  const scope:Prisma.OrderWhereInput=productsOnly?{productRequest:{isNot:null},subscriptionId:null}:{OR:[{productRequest:{is:null}},{subscriptionId:{not:null}}]};
  const [past,subscriptions,active]=await Promise.all([
    includeHistory?historyPage(customerId,page,productsOnly,filter,scope):Promise.resolve({orders:[],count:0}),
    productsOnly ? Promise.resolve([]) : customerPlans(customerId),
    prisma.order.findMany({where:{customerId,status:{notIn:[...terminal]},...scope},orderBy:[{scheduledFor:"asc"},{id:"asc"}],select:orderSelect(customerId)}),
  ]);
  return [past.orders,subscriptions,past.count,active] as const;
}
