import {randomUUID} from "node:crypto";
import {Prisma} from "@/app/generated/prisma/client";
import {prisma} from "@/lib/prisma";
import {lockWallet} from "@/lib/marketplace-rules";
import {lockCourier} from "@/lib/delivery-batches";
import {deliveryReleaseInput,releaseAuditPrefix,handoverHelpPrefix,releaseMode,releaseReasonLabel,type DeliveryReleaseInput} from "./delivery-release-policy";

export class DeliveryReleaseError extends Error{constructor(public code:string,public status=409){super(code);}}
export async function releaseDelivery(deliveryId:string,userId:string,agentId:string,input:DeliveryReleaseInput){
  const parsed=deliveryReleaseInput.safeParse(input);
  if(!parsed.success)throw new DeliveryReleaseError("INVALID_RELEASE_REASON",400);
  const owner=await prisma.delivery.findUnique({where:{id:deliveryId},select:{order:{select:{customerId:true}}}});
  if(!owner)throw new DeliveryReleaseError("DELIVERY_NOT_FOUND",404);
  return prisma.$transaction(async tx=>{
    // Use the same customer/courier/delivery lock order as acceptance and completion.
    await lockWallet(tx,owner.order.customerId);
    await lockCourier(tx,agentId);
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"delivery:"+deliveryId},0))`;
    const delivery=await tx.delivery.findUnique({where:{id:deliveryId},include:{order:{include:{mother:{select:{userId:true}},bulkDeliveryRequest:{select:{id:true}}}}}});
    if(!delivery)throw new DeliveryReleaseError("DELIVERY_NOT_FOUND",404);
    const prefix=releaseAuditPrefix+deliveryId+":"+agentId+":";
    if(delivery.agentId!==agentId){
      const past=await tx.orderEvent.findFirst({where:{orderId:delivery.orderId,actorUserId:userId,detail:{startsWith:prefix}},select:{createdAt:true}});
      if(past)return {released:true,supportRequired:false,orderId:delivery.orderId,replayed:true,reofferAt:past.createdAt.toISOString()};
      throw new DeliveryReleaseError("DELIVERY_NOT_FOUND",404);
    }
    const agent=await tx.deliveryAgentProfile.findFirst({where:{id:agentId,userId,verificationStatus:"APPROVED",user:{status:"ACTIVE"}},select:{id:true}});
    if(!agent)throw new DeliveryReleaseError("COURIER_NOT_APPROVED",403);
    const mode=releaseMode(delivery,delivery.order.status);
    if(mode==="UNAVAILABLE")throw new DeliveryReleaseError("DELIVERY_NO_LONGER_ACTIVE");
    const collected=mode==="SUPPORT",arranged=Boolean(delivery.order.bulkDeliveryRequest),supportRequired=collected||arranged,now=new Date();
    const auditKey=(supportRequired?handoverHelpPrefix+deliveryId+":"+agentId+":":prefix);
    if(supportRequired&&await tx.orderEvent.findFirst({where:{orderId:delivery.orderId,actorUserId:userId,detail:{startsWith:auditKey}},select:{id:true}}))return {released:false,supportRequired:true,orderId:delivery.orderId,replayed:true};
    const state=delivery.order.status==="DELIVERY_ASSIGNED"?"READY_FOR_PICKUP":delivery.order.status;
    if(!supportRequired){
      const updated=await tx.delivery.updateMany({where:{id:delivery.id,agentId,status:{in:["ASSIGNED","ACCEPTED","GOING_TO_PICKUP"]},pickupAt:null,order:{status:{notIn:["CANCELLED","FAILED","DELIVERED","PICKED_UP","OUT_FOR_DELIVERY"]}}},data:{kitchenOfferAgentId:null,kitchenOfferExpiresAt:null,agentId:null,status:"ASSIGNED",acceptedAt:null,assignedAt:null,batchId:null,handoverNonce:null,handoverAttempts:0,handoverLockedUntil:null,handoverMethod:null,trackingReference:"PS-"+randomUUID(),currentLatitude:null,currentLongitude:null,currentAccuracyMeters:null,locationUpdatedAt:null,locationConsentAt:null,liveLocationAudience:null,estimatedPayout:null,estimatedDistanceKm:null,estimationRule:Prisma.DbNull,failureReason:null}});
      if(updated.count!==1)throw new DeliveryReleaseError("DELIVERY_CHANGED");
      // Releasing a rider never changes payment, food stock, wallet or the customer booking.
      if(delivery.order.status==="DELIVERY_ASSIGNED")await tx.order.update({where:{id:delivery.orderId},data:{status:"READY_FOR_PICKUP"}});
      await tx.courierOfferDecline.upsert({where:{agentId_orderId:{agentId,orderId:delivery.orderId}},create:{agentId,orderId:delivery.orderId},update:{}});
      await tx.notification.updateMany({where:{userId,entityId:delivery.orderId,kind:"DELIVERY"},data:{readAt:now,emailPending:false}});
    }
    const reason=releaseReasonLabel(parsed.data.reason);
    await tx.orderEvent.create({data:{orderId:delivery.orderId,actorUserId:userId,status:supportRequired?delivery.order.status:state,detail:auditKey+JSON.stringify({...parsed.data,deliveryId,agentId,collected,arranged,previousDeliveryStatus:delivery.status})}});
    const admins=await tx.user.findMany({where:{role:"ADMIN",status:"ACTIVE"},select:{id:true},take:100});
    const title=supportRequired?"Courier handover help required":"Courier released delivery";
    await tx.notification.createMany({data:[
      ...admins.map(admin=>({userId:admin.id,entityId:delivery.orderId,kind:"SYSTEM",title,body:delivery.order.orderNumber+" · "+reason+(collected?". Food is already collected; arrange a supervised handover. The delivery remains assigned.":arranged?". Arranged bulk delivery needs an operations-approved replacement. The delivery remains assigned.":". Customer order and payment are unchanged.")})),
      {userId,entityId:delivery.orderId,kind:"DELIVERY",title:supportRequired?"Handover help requested":"Delivery released",body:delivery.order.orderNumber+(supportRequired?" · Contact support. Your delivery remains assigned until the team confirms the handover or replacement.":" · Removed from your route. The customer order is still active.")},
      {userId:delivery.order.customerId,entityId:delivery.orderId,kind:"DELIVERY",title:supportRequired?"Delivery support is helping":"Finding another courier",body:delivery.order.orderNumber+(supportRequired?" · Your courier has asked our team for help. Check your order for updates.":" · Your order and payment are unchanged. We are looking for another available courier.")},
      {userId:delivery.order.mother.userId,entityId:delivery.orderId,kind:"DELIVERY",title,body:delivery.order.orderNumber+(collected?" · Food is with the courier. Contact support for a supervised handover.":arranged?" · Contact support to arrange a replacement courier.":" · Please keep the order ready for the next confirmed courier.")},
    ]});
    return {released:!supportRequired,supportRequired,orderId:delivery.orderId,replayed:false,...(!supportRequired?{reofferAt:now.toISOString()}:{})};
  });
}
