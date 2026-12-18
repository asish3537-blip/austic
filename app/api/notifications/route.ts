import {sendPendingOrderEmails} from "@/lib/order-email";
import { after, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rejectCrossOrigin } from "@/lib/http";
import { sendPendingPush } from "@/lib/web-push";
import { customerEmailSettings, saveCustomerEmailSettings } from "@/lib/customer-email-journey";
import { customerEmailConsentKinds } from "@/lib/customer-email-kinds";
import { readBoundedBody } from "@/lib/request-body";
import { z } from "zod";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const user = await getCurrentUser(); if (!user || user.status !== "ACTIVE") return NextResponse.json({ error: "Sign in first." }, { status: 403 });
  if (request && new URL(request.url).searchParams.get("emailPreferences") === "1") {
    if (user.role !== "CUSTOMER") return NextResponse.json({ error: "Customer access required." }, { status: 403 });
    const { orders } = await customerEmailSettings(user.id);
    return NextResponse.json({ orders }, { headers: { "Cache-Control": "private, no-store" } });
  }
  const [items, unread] = await Promise.all([prisma.notification.findMany({ where: { userId: user.id, kind: { notIn: ["DEMO", ...customerEmailConsentKinds] } }, orderBy: { createdAt: "desc" }, take: 30, select: { id: true, title: true, body: true, kind: true, entityId:true, createdAt: true, readAt: true } }), prisma.notification.count({ where: { userId: user.id, readAt: null, createdAt:{gte:new Date(Date.now()-24*60*60*1000)}, kind: { notIn: ["DEMO", ...customerEmailConsentKinds] } } })]);
  after(async () => {await Promise.allSettled([sendPendingPush([user.id]),sendPendingOrderEmails([user.id])]);});
  const ordersHref=user.role==="MOTHER"?"/mother/dashboard#incoming-orders":user.role==="DELIVERY_AGENT"?"/delivery/dashboard#delivery-route":user.role==="ADMIN"?"/admin/orders":"/customer/orders";
  const orderIds=items.flatMap(item=>item.entityId&&["ORDER","PAYMENT","DELIVERY"].includes(item.kind)?[item.entityId]:[]);
  const customerOrders=user.role==="CUSTOMER"&&orderIds.length?await prisma.order.findMany({where:{id:{in:orderIds},customerId:user.id},select:{id:true,productRequest:{select:{id:true}}}}):[];
  const destinations=new Map(customerOrders.map(order=>[order.id,(order.productRequest?"/customer/purchases":"/customer/orders")+"#order-"+order.id]));
  const linkedItems=items.map(item=>({...item,href:item.entityId&&destinations.get(item.entityId)||undefined}));
  return NextResponse.json({ items:linkedItems, unread,ordersHref,asOf:new Date().toISOString() }, { headers: { "Cache-Control": "private, no-store" } });
}
export async function POST(request: Request) {
  const blocked = rejectCrossOrigin(request); if (blocked) return blocked;
  const user = await getCurrentUser(); if (!user || user.status !== "ACTIVE") return NextResponse.json({ error: "Sign in first." }, { status: 403 });
  if (new URL(request.url).searchParams.get("emailPreferences") === "1") {
    if (user.role !== "CUSTOMER") return NextResponse.json({ error: "Customer access required." }, { status: 403 });
    const raw = await readBoundedBody(request, 512).then(JSON.parse).catch(() => null);
    const preferences = z.object({ orders: z.boolean(), offers: z.boolean().optional() }).safeParse(raw);
    if (!preferences.success) return NextResponse.json({ error: "Choose your email preferences." }, { status: 400 });
    await saveCustomerEmailSettings(user.id, preferences.data);
    return NextResponse.json({ saved: true }, { headers: { "Cache-Control": "private, no-store" } });
  }
  const body = z.object({ id: z.string().uuid().optional(), all: z.boolean().optional() }).safeParse(await request.json().catch(() => null));
  if (!body.success || (!body.data.id && body.data.all !== true)) return NextResponse.json({ error: "Choose a notification." }, { status: 400 });
  await prisma.notification.updateMany({ where: { userId: user.id, readAt: null, ...(body.data.all ? {} : { id: body.data.id }) }, data: { readAt: new Date() } });
  return NextResponse.json({ saved: true });
}
