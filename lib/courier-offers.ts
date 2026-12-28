import {kitchenOfferAllows,fleetOfferAllows} from "./kitchen-delivery-policy";
import {courierOfferTitles,queueOfferMail} from "./courier-offer-mail-policy";
import {sendPendingOrderEmails} from "@/lib/order-email";
import {serviceDay} from "@/lib/meal-dispatch-day";
import {fulfilmentFilter} from "@/lib/cod";
import {lockCourier} from "@/lib/delivery-batches";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { courierCovers } from "@/lib/courier-area";
export { courierCovers, type CourierArea } from "@/lib/courier-area";
import { sendPendingPush } from "@/lib/web-push";
export function scheduleCourierOffers(orderIds: string[], options:{reofferAt?:string}={}) {
  after(async () => {
    try {
      const orders = await prisma.order.findMany({ where: { id:{in:orderIds},...fulfilmentFilter,bulkDeliveryRequest:null, orderNumber:{not:{startsWith:"TEST-LIFE-"}}, scheduledFor:serviceDay(),status:{in:["CONFIRMED","PREPARING","READY_FOR_PICKUP"]} }, include:{kitchen:true,delivery:{select:{agentId:true,acceptedAt:true,kitchenOfferAgentId:true,kitchenOfferExpiresAt:true}}} });
      const agents = await prisma.deliveryAgentProfile.findMany({ where:{isAvailable:true,verificationStatus:"APPROVED",user:{status:"ACTIVE",email:{not:{endsWith:"@paustik.invalid"}}}} });
      const recipients = new Set<string>();
      for(const order of orders) for(const agent of agents.filter(a=>order.delivery?.agentId ? a.id===order.delivery.agentId : (fleetOfferAllows(order,a)&&(!order.delivery||kitchenOfferAllows(order.delivery,a.id))&&courierCovers(a,order.kitchen))).slice(0,30)) {
        const offered=await prisma.$transaction(async tx=>{
          await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"courier-offer:"+order.id+":"+agent.userId},0))`;
          await lockCourier(tx,agent.id);
          if(await tx.courierOfferDecline.findUnique({where:{agentId_orderId:{agentId:agent.id,orderId:order.id}}}))return false;
          const current=await tx.order.findFirst({where:{id:order.id,...fulfilmentFilter,bulkDeliveryRequest:null,scheduledFor:serviceDay(),status:{in:["CONFIRMED","PREPARING","READY_FOR_PICKUP"]}},include:{delivery:{select:{agentId:true,acceptedAt:true,kitchenOfferAgentId:true,kitchenOfferExpiresAt:true}},kitchen:true}});
          if(!current||(current.delivery?.agentId?current.delivery.agentId!==agent.id:(!fleetOfferAllows(current,agent)||!courierCovers(agent,current.kitchen)||current.delivery&&!kitchenOfferAllows(current.delivery,agent.id))))return false;
          const title=current.status==="READY_FOR_PICKUP"?"Nearby delivery ready for pickup":"New upcoming delivery nearby";
          const since=options.reofferAt&&Number.isFinite(Date.parse(options.reofferAt))?new Date(options.reofferAt):null;
          const exists=await tx.notification.findFirst({where:{userId:agent.userId,entityId:order.id,title,kind:"DELIVERY",...(since?{createdAt:{gte:since}}:{})}});
          if(exists)return false;
          const priorMail=await tx.notification.findFirst({where:{userId:agent.userId,entityId:order.id,kind:"DELIVERY",title:{in:courierOfferTitles},OR:[{emailPending:true},{emailSentAt:{not:null}},{emailAttempts:{gt:0}}]},select:{id:true}});
          const emailPending=queueOfferMail(current.paymentStatus,current.delivery?.acceptedAt??null,!!priorMail);
          await tx.notification.create({data:{userId:agent.userId,entityId:order.id,title,kind:"DELIVERY",emailPending,body:order.kitchen.name+" · "+order.kitchen.locality+". Open Your deliveries for the estimated pay and pickup time. Assignment is not guaranteed."}});
          return true;
        });
        if(offered)recipients.add(agent.userId);
      }
      if(recipients.size)await Promise.allSettled([sendPendingPush([...recipients]),sendPendingOrderEmails([...recipients])]);
    }catch{console.error("Nearby courier offer dispatch could not finish.");}
  });
}
