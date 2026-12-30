import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { serviceUnavailable } from "@/lib/http";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const user = await getCurrentUser();
  if (user?.status !== "ACTIVE" || user.role !== "CUSTOMER") {
    return NextResponse.json({ error: "Customer access required." }, { status: 403, headers });
  }
  try {
    const [orders, parcels] = await Promise.all([
      prisma.order.findMany({
        where: { customerId: user.id, status: { notIn: ["DELIVERED", "CANCELLED", "FAILED"] } },
        orderBy: { scheduledFor: "asc" }, take: 8,
        select: { id: true, status: true, scheduledFor: true, subscriptionId:true, productRequest: { select: { id: true } }, items: { select: { mealName: true } } },
      }),
      prisma.asapShipment.findMany({
        where: { senderId: user.id, status: { in: ["OFFERED", "ACCEPTED", "PICKED_UP"] } },
        orderBy: { createdAt: "desc" }, take: 5,
        select: { id: true, status: true, offerEndsAt: true },
      }),
    ]);
    return NextResponse.json({ deliveries: [
      ...orders.map(order => ({
        id: order.id, title: order.items.map(item => item.mealName).join(", ") || "Paustik order",
        status: order.status, scheduledFor: order.scheduledFor.toISOString(),
        href: (order.productRequest && !order.subscriptionId ? "/customer/purchases#order-" : "/customer/orders#order-") + order.id,
      })),
      ...parcels.filter(parcel => parcel.status !== "OFFERED" || parcel.offerEndsAt.getTime() > Date.now()).map(parcel => ({
        id: parcel.id, title: "ASAP parcel", status: parcel.status, href: "/asap",
      })),
    ] }, { headers });
  } catch {
    return serviceUnavailable();
  }
}
