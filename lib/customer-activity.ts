import "server-only";
import {prisma} from "@/lib/prisma";
import { reorderItemSelect } from "@/lib/order-actions";
const orderSelect = (customerId:string)=>({
        id: true,
        orderNumber: true,
        status: true,
        paymentStatus: true,
        payments: { where: { status: "PENDING" }, select: { amount: true } },
        orderedAt: true,
        scheduledFor: true,
        totalAmount: true, subtotal: true, deliveryFee: true, discountAmount: true, taxAmount: true,
        currency: true,
        kitchen: { select: { id:true, name: true } },
        items: { select: reorderItemSelect },
        delivery: { select: { status: true } },
        ratings: { where: { authorId: customerId }, select: { mealScore: true, deliveryScore: true } },
      } as const);
const terminal = ["DELIVERED", "CANCELLED", "FAILED"] as const;
export async function loadCustomerActivity(customerId: string, page: number, productsOnly=false) {
  return Promise.all([
    prisma.order.findMany({
      where: { customerId,status:{in:[...terminal]},...(productsOnly?{productRequest:{isNot:null}}:{productRequest:{is:null}}) },
      orderBy: { orderedAt: "desc" },
      take: 20,
      skip: (page - 1) * 20,
      select: orderSelect(customerId),
    }),
    prisma.subscription.findMany({
      where: { customerId },
      orderBy: { createdAt: "desc" },
      take: 4,
      select: {
        id: true,
        status: true,
        startsAt: true,
        endsAt: true,
        nextRenewalAt: true,
        mealPlan: { select: { name: true, cadence: true, mealCount: true, price: true, currency: true } },
      },
    }),
    prisma.order.count({ where: { customerId,status:{in:[...terminal]},...(productsOnly?{productRequest:{isNot:null}}:{productRequest:{is:null}}) } }),
    prisma.order.findMany({where:{customerId,status:{notIn:[...terminal]},...(productsOnly?{productRequest:{isNot:null}}:{productRequest:{is:null}})},orderBy:{scheduledFor:"asc"},select:orderSelect(customerId)}),
  ]);
}


export async function loadRepeatOrder(customerId: string, kitchenId: string, orderId: string) {
  const order = await prisma.order.findFirst({
    where: { id: orderId, customerId, kitchenId, productRequest: { is: null } },
    select: { currency: true, items: { select: reorderItemSelect } },
  });
  return order && {
    currency: order.currency.trim(),
    items: order.items.map(item => ({
      mealId: item.mealId,
      mealName: item.mealName,
      unitPrice: Number(item.unitPrice),
    })),
  };
}
