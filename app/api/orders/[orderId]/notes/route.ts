import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readBoundedBody } from "@/lib/request-body";
import { rejectCrossOrigin } from "@/lib/http";
import { canWriteOrderNote, orderNoteInput, readOrderNotes, visibleOrderNotes } from "@/lib/order-notes";
import type { Prisma } from "@/app/generated/prisma/client";

const headers = {"Cache-Control":"private, no-store"};
const missing = () => NextResponse.json({ error:"Order notes are unavailable." }, { status:404, headers });

async function scopeFor(context: {params:Promise<{orderId:string}>}) {
  const user = await getCurrentUser();
  const { orderId } = await context.params;
  if (!user || user.status !== "ACTIVE" || !z.string().uuid().safeParse(orderId).success) return null;
  const participant: Prisma.OrderWhereInput | null = user.role === "CUSTOMER" ? {customerId:user.id} : user.role === "MOTHER" ? {mother:{userId:user.id}} : user.role === "DELIVERY_AGENT" ? {delivery:{agent:{userId:user.id},status:{in:["ACCEPTED","GOING_TO_PICKUP","PICKED_UP","OUT_FOR_DELIVERY"]}}} : null;
  if (!participant) return null;
  return { role:user.role, where:{ id:orderId, ...participant, orderNumber:{not:{startsWith:"TEST-LIFE-"}} } };
}

export async function GET(_request:Request, context: {params:Promise<{orderId:string}>}) {
  const scope = await scopeFor(context);
  if (!scope) return missing();
  const order = await prisma.order.findFirst({where:scope.where, select:{notes:true}});
  if (!order) return missing();
  return NextResponse.json(visibleOrderNotes(readOrderNotes(order.notes),scope.role), {headers});
}

export async function POST(request:Request, context: {params:Promise<{orderId:string}>}) {
  const blocked = rejectCrossOrigin(request);
  if (blocked) return blocked;
  const scope = await scopeFor(context);
  if (!scope) return missing();
  const parsed = orderNoteInput.safeParse(await readBoundedBody(request, 4096).then(JSON.parse).catch(() => null));
  if (!parsed.success) return NextResponse.json({error:"Use 240 characters or fewer for an order note."},{status:400,headers});
  const input = parsed.data;
  const order = await prisma.order.findFirst({where:scope.where,select:{notes:true,status:true}});
  if (!order || !canWriteOrderNote(scope.role,order.status,input.channel)) return missing();
  const notes = readOrderNotes(order.notes);
  if (input.channel === "contact") notes.allowCall = input.allowCall;
  else {
    if (input.channel !== "kitchen") {
      const sent = notes.customerNotesSent ?? 0;
      if (sent >= 2) return NextResponse.json({error:"You can send up to two notes for this delivery."},{status:409,headers});
      notes.customerNotesSent = sent + 1;
    }
    notes[input.channel] = input.text;
    if (input.channel === "delivery") notes.handover = input.handover || undefined;
  }
  const result = await prisma.order.updateMany({where:{...scope.where,status:order.status,notes:order.notes},data:{notes:JSON.stringify(notes)}});
  if (!result.count) return NextResponse.json({error:"Order notes changed. Reopen them and try again."},{status:409,headers});
  return NextResponse.json(visibleOrderNotes(notes,scope.role),{headers});
}
