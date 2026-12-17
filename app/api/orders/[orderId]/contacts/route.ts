import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { orderContacts } from "@/lib/order-calling";

const partner = {
  id: true, name: true, status: true, phone: true, deliveryPhone:true,
  addresses: { where: { isDefault: true }, orderBy: { updatedAt: "desc" as const }, take: 1,
    select: { recipientName: true, phone: true } },
};
const headers = { "Cache-Control": "private, no-store" };

export async function GET(_request: Request, context: {params: Promise<{orderId:string}>}) {
  const user = await getCurrentUser();
  const {orderId} = await context.params;
  const unavailable = () => NextResponse.json({contacts: []}, {status: 404, headers});
  if (!user || user.status !== "ACTIVE" || !z.string().uuid().safeParse(orderId).success) return unavailable();
  const scope = user.role === "CUSTOMER" ? {customerId: user.id}
    : user.role === "MOTHER" ? {mother: {userId: user.id}}
    : user.role === "DELIVERY_AGENT" ? {delivery: {is: {agent: {is: {userId: user.id}}}}}
    : null;
  if (!scope) return unavailable();
  const order = await prisma.order.findFirst({
    where: {id: orderId, orderNumber: {not: {startsWith: "TEST-LIFE-"}}, ...scope},
    select: {
      status: true, customerId: true, address: {select: {userId: true, phone: true}},
      mother: {select: {user: {select: partner}}},
      delivery: {select: {status: true, agent: {select: {user: {select: partner}}}}},
    },
  });
  if (!order) return unavailable();
  return NextResponse.json({contacts: orderContacts(order, user)}, {headers});
}
