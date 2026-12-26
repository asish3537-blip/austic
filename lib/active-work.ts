import {partnerPlanScope} from "@/lib/plan-alerts";
import "server-only";
import { prisma } from "@/lib/prisma";
import { isCashOrder } from "@/lib/cod";
import { orderUpdatePath, notificationTarget } from "@/lib/notification-target";

export type ActiveWork = {
  id:string; title:string; detail?:string; status:string; scheduledFor?:string;
  paymentStatus?:string; href:string; action?:string;
};

export async function loadActiveWork(user:{id:string;role:string}):Promise<ActiveWork[]> {
  const rider=user.role==="DELIVERY_AGENT";
  const customer=user.role==="CUSTOMER";
  const mother=user.role==="MOTHER";
  if (!rider && !customer && !mother) return [];
  const agent=rider ? await prisma.deliveryAgentProfile.findUnique({
    where:{userId:user.id},select:{id:true,verificationStatus:true},
  }) : null;
  if (rider && agent?.verificationStatus!=="APPROVED") return [];
  const orderScope=customer?{customerId:user.id}:mother?{mother:{userId:user.id}}:{delivery:{agentId:agent!.id}};
  const now=new Date();
  const [orders,parcels,school]=await Promise.all([
    prisma.order.findMany({
      where:{...orderScope,...(!customer?{AND:partnerPlanScope(now)}:{}),status:{notIn:["DELIVERED","CANCELLED","FAILED"]},
        ...(rider?{delivery:{agentId:agent!.id,status:{notIn:["DELIVERED","CANCELLED","FAILED"]}}}:{})},
      orderBy:[{scheduledFor:"asc"},{id:"asc"}],take:customer?56:8,
      select:{id:true,subscriptionId:true,orderNumber:true,status:true,paymentStatus:true,policySnapshot:true,scheduledFor:true,productRequest:{select:{id:true}},
        kitchen:{select:{name:true}},items:{select:{mealName:true,quantity:true}},delivery:{select:{id:true,status:true,acceptedAt:true}}},
    }),
    mother?[]:prisma.asapShipment.findMany({
      where:{...(customer?{senderId:user.id}:{courierId:agent!.id}),
        OR:[{status:{in:["ACCEPTED","PICKED_UP"]}},{status:"OFFERED",offerEndsAt:{gt:now}}]},
      orderBy:{createdAt:"desc"},take:5,select:{id:true,status:true},
    }),
    mother?[]:prisma.scoofooBooking.findMany({
      where:{...(customer?{guardianId:user.id}:{courierId:agent!.id}),
        status:{in:["REQUESTED","CONFIRMED","READY","PICKED_UP","LATE"]}},
      orderBy:{arrivalDeadline:"asc"},take:5,select:{id:true,status:true,arrivalDeadline:true},
    }),
  ]);
  return [
    ...orders.filter((order,i)=>!customer||!order.subscriptionId||orders.findIndex(o=>o.subscriptionId===order.subscriptionId)===i).slice(0,8).map(order=>{
      if(customer&&order.subscriptionId){
        const days=orders.filter(o=>o.subscriptionId===order.subscriptionId);
        return {id:order.subscriptionId,title:order.kitchen.name+" · Meal plan",
          detail:days.length+" · "+order.items.map(item=>item.mealName).join(", "),
          status:order.status,scheduledFor:order.scheduledFor.toISOString(),
          href:"/customer/orders?plans=1#plan-"+order.subscriptionId};
      }
      const pendingOffer=rider&&order.delivery?.status==="ASSIGNED"&&!order.delivery.acceptedAt;
      const target=pendingOffer?notificationTarget("DELIVERY_AGENT",{...order,offeredToRider:true}):null;
      return {
        id:order.id,title:customer?(order.items.map(item=>item.quantity+" × "+item.mealName).join(", ")||order.kitchen.name):order.kitchen.name,detail:customer?order.kitchen.name:order.items.map(item=>item.quantity+" × "+item.mealName).join(", "),
        status:["PICKED_UP","OUT_FOR_DELIVERY"].includes(order.delivery?.status??"")?order.delivery!.status:order.status,
        scheduledFor:order.scheduledFor.toISOString(),
        paymentStatus:order.paymentStatus==="PENDING"&&isCashOrder(order.policySnapshot)?"Cash due at delivery":order.paymentStatus,
        href:customer?(order.productRequest?"/customer/purchases#order-":"/customer/orders#order-")+order.id:target?.href??orderUpdatePath(order.id),action:target?.action,
      };
    }),
    ...parcels.map(parcel=>({id:parcel.id,title:"ASAP parcel",status:parcel.status,href:rider?"/delivery/dashboard#asap-deliveries":"/asap"})),
    ...school.map(booking=>({id:booking.id,title:"SCOFOO school tiffins",status:booking.status,
      scheduledFor:booking.arrivalDeadline.toISOString(),href:rider?"/delivery/dashboard#school-deliveries":"/school-tiffins"})),
  ];
}
