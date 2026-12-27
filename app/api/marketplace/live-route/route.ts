import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { serviceUnavailable } from "@/lib/http";
import { liveDeliveryLeg } from "@/lib/live-delivery-privacy";

const headers = { "Cache-Control": "private, no-store" };
const response = (data:object, status=200) => NextResponse.json(data, {status, headers});
const point = (a:{latitude:unknown;longitude:unknown}) => a.latitude == null || a.longitude == null ? null : {latitude:Number(a.latitude),longitude:Number(a.longitude)};
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.status !== "ACTIVE" || (user.role !== "MOTHER" && user.role !== "CUSTOMER")) return response({error:"Access denied."},403);
  const orderId = z.string().uuid().safeParse(request.nextUrl.searchParams.get("orderId"));
  if (!orderId.success) return response({error:"Invalid order."},400);
  try {
    const order = await prisma.order.findFirst({
      where: {id:orderId.data, ...(user.role === "MOTHER" ? {mother:{userId:user.id}} : {customerId:user.id})},
      select:{status:true,kitchen:{select:{latitude:true,longitude:true}},address:{select:{latitude:true,longitude:true}},
        delivery:{select:{status:true,agentId:true,pickupAt:true,locationConsentAt:true,liveLocationAudience:true,currentLatitude:true,currentLongitude:true,currentAccuracyMeters:true,locationUpdatedAt:true,
          agent:{select:{verificationStatus:true,user:{select:{status:true,name:true}}}}}}
      },
    });
    if (!order) return response({error:"Order not found."},404);
    const d = order.delivery, audience = user.role, kitchen=point(order.kitchen);
    const assigned = !!d?.agentId && d.agent?.verificationStatus==="APPROVED" && d.agent.user.status==="ACTIVE";
    const correctLeg = audience==="MOTHER" ? d?.status==="GOING_TO_PICKUP" : d?.status==="OUT_FOR_DELIVERY";
    const activeJobs = assigned && correctLeg && d?.liveLocationAudience===audience
      ? await prisma.delivery.count({where:{agentId:d.agentId,status:{in:["ACCEPTED","GOING_TO_PICKUP","PICKED_UP","OUT_FOR_DELIVERY"]},order:{status:{notIn:["CANCELLED","DELIVERED","FAILED"]}}}}) : 0;
    const rider = d && point({latitude:d.currentLatitude,longitude:d.currentLongitude});
    const map = liveDeliveryLeg({audience, optedAudience:d?.liveLocationAudience??null, deliveryStatus:d?.status??null, orderStatus:order.status, pickupAt:d?.pickupAt??null, assigned, activeJobs,
      consent:!!d?.locationConsentAt, fix:rider&&d?.locationUpdatedAt&&d.currentAccuracyMeters!==null ? {...rider,updatedAt:d.locationUpdatedAt,accuracyMeters:Number(d.currentAccuracyMeters)} : null,
      kitchen,destination:audience==="MOTHER"?kitchen:point(order.address)});
    // Never transmit the other party's destination, raw GPS history, or a location from a different route.
    return response({orderStatus:order.status,deliveryStatus:d?.status??null,riderName:assigned?d?.agent?.user.name:null,map, destination:audience==="CUSTOMER"&&["CONFIRMED","PREPARING","READY_FOR_PICKUP","DELIVERY_ASSIGNED","OUT_FOR_DELIVERY"].includes(order.status)?point(order.address):null});
  }catch{return serviceUnavailable();}
}
