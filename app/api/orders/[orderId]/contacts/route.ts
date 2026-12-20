import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { orderCallParticipants, privateContactConsentKind as consentKind } from "@/lib/order-calling";
import { rejectCrossOrigin } from "@/lib/http";
import type { Prisma } from "@/app/generated/prisma/client";
import { readBoundedBody } from "@/lib/request-body";
import { scheduleEntityPush } from "@/lib/web-push";
import { readOrderNotes } from "@/lib/order-notes";

const partner = {
  id: true, name: true, status: true, phone: true, deliveryPhone:true,
  addresses: { where: { isDefault: true }, orderBy: { updatedAt: "desc" as const }, take: 1,
    select: { recipientName: true, phone: true } },
};
const headers = { "Cache-Control": "private, no-store" };
const unavailable = () => NextResponse.json({contacts: []}, {status: 404, headers});
const statusLabel = { request: "requested", approve: "approved", revoke: "revoked" } as const;
const actionSchema = z.object({ action: z.enum(["request", "approve", "revoke"]), id: z.string().uuid() });

async function participants(db: Prisma.TransactionClient, orderId: string, user: {id: string; role: string}) {
  const scope = user.role === "CUSTOMER" ? {customerId: user.id}
    : user.role === "MOTHER" ? {mother: {userId: user.id}}
    : user.role === "DELIVERY_AGENT" ? {delivery: {is: {agent: {is: {userId: user.id}}}}}
    : null;
  if (!scope) return {people:[], allowCustomerCall:false};
  const order = await db.order.findFirst({
    where: {id: orderId, orderNumber: {not: {startsWith: "TEST-LIFE-"}}, ...scope},
    select: {
      status: true, customerId: true, notes:true, address: {select: {userId: true, phone: true}},
      mother: {select: {user: {select: partner}}},
      delivery: {select: {status: true, agent: {select: {user: {select: partner}}}}},
    },
  });
  return {people:order ? orderCallParticipants(order) : [], allowCustomerCall:readOrderNotes(order?.notes ?? null).allowCall === true};
}

async function latestConsent(db: Prisma.TransactionClient, ownerId: string, requesterId: string, orderId: string) {
  const row = await db.notification.findFirst({ where: { userId: ownerId, entityId: orderId, kind: consentKind, title: requesterId }, orderBy: [{createdAt:"desc"},{id:"desc"}], select: { body: true } });
  return row?.body;
}

export async function GET(_request: Request, context: {params: Promise<{orderId:string}>}) {
  const user = await getCurrentUser();
  const {orderId} = await context.params;
  if (!user || user.status !== "ACTIVE" || !z.string().uuid().safeParse(orderId).success) return unavailable();
  const { people, allowCustomerCall } = await participants(prisma, orderId, user);
  if (!people.some(person => person.id === user.id && person.role === user.role)) return unavailable();
  const consent = await Promise.all(people.flatMap(person => {
    const id = person.id;
    if (!id || id === user.id || (user.role === "CUSTOMER" && person.role !== "MOTHER")) return [];
    return [(async () => {
      const [outgoing, incoming] = await Promise.all([latestConsent(prisma, id, user.id, orderId), latestConsent(prisma, user.id, id, orderId)]);
    return { id, label: person.label, outgoing, incoming, phone: outgoing === "approved" || person.role === "CUSTOMER" && allowCustomerCall ? person.phone : undefined };
    })()];
  }));
  return NextResponse.json({contacts: consent}, {headers});
}

export async function POST(request: Request, context: {params: Promise<{orderId:string}>}) {
  const blocked = rejectCrossOrigin(request);
  if (blocked) return blocked;
  const user = await getCurrentUser();
  const {orderId} = await context.params;
  const parsed = actionSchema.safeParse(await readBoundedBody(request, 512).then(JSON.parse).catch(() => null));
  if (!user || user.status !== "ACTIVE" || !z.string().uuid().safeParse(orderId).success || !parsed.success || user.id === parsed.data.id) return unavailable();
  const {action, id} = parsed.data;
  const ownerId = action === "request" ? id : user.id;
  const requesterId = action === "request" ? user.id : id;
  const saved = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"contact:" + orderId + ":" + ownerId + ":" + requesterId},0))`;
    const { people } = await participants(tx, orderId, user);
    if (!people.some(person => person.id === user.id && person.role === user.role) || !people.some(person => person.id === id)) return false;
    if (action === "request" && user.role === "CUSTOMER" && !people.some(person => person.id === id && person.role === "MOTHER")) return false;
    const current = await latestConsent(tx, ownerId, requesterId, orderId);
    if (current === statusLabel[action]) return true;
    if (action === "request" ? current === "approved" : action === "approve" ? current !== "requested" : current !== "approved" && current !== "requested") return false;
    if (action === "request" && current === "revoked") return false;
    await tx.notification.create({ data: { userId: ownerId, entityId: orderId, kind: consentKind, title: requesterId, body: statusLabel[action], emailPending: false, readAt: new Date() } });
    if (action !== "revoke") await tx.notification.create({ data: { userId: id, entityId: orderId, kind: "SYSTEM", emailPending: false,
      title: action === "request" ? "Delivery call request" : "Delivery call approved",
      body: action === "request" ? "Open Delivery contacts on this order to review the request." : "You can now use the Call button for this order.",
    } });
    return true;
  });
  if (!saved) return unavailable();
  if (action !== "revoke") scheduleEntityPush([orderId]);
  return NextResponse.json({saved}, {headers});
}
