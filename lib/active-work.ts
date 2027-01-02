import "server-only";
import { prisma } from "@/lib/prisma";
import { isCashOrder,isFulfillableCod } from "@/lib/cod";
import {indiaDate} from "@/lib/service-windows";
import {reservationExpired} from "@/lib/meal-dispatch-day";
import {deliveryHandoverCode} from "@/lib/delivery-handover";
import { orderUpdatePath, notificationTarget } from "@/lib/notification-target";

export type ActiveWork = {
  id:string; title:string; detail?:string; status:string; scheduledFor?:string;
  paymentStatus?:string; href:string; action?:string;paymentDuePaise?:number;handoverCode?:string;pickupAvailable?:boolean;paymentAudience?:"customer"|"rider"; paymentReview?:{id:string;href:string}; kitchenAction?:string;
};

export async function loadActiveWork(user:{id:string;role:string},acceptedOnly=false):Promise<ActiveWork[]> {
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
      where:{...orderScope,status:{notIn:["DELIVERED","CANCELLED","FAILED"]},
        ...(rider?{delivery:{agentId:agent!.id,status:{notIn:["DELIVERED","CANCELLED","FAILED"]},...(acceptedOnly?{OR:[{status:{not:"ASSIGNED" as const}},{acceptedAt:{not:null}}]}:{})}}:{})},
      orderBy:[{scheduledFor:"asc"},{id:"asc"}],take:8,
      select:{id:true,orderNumber:true,status:true,paymentStatus:true,policySnapshot:true,subscriptionId:true,scheduledFor:true,orderedAt:true,weeklyPaymentDueAt:true,payments:{where:{status:"PENDING"},select:{amount:true,currency:true,provider:true,weeklyPaymentId:true}},productRequest:{select:{id:true}},
        kitchen:{select:{name:true}},items:{select:{mealName:true,quantity:true}},delivery:{select:{id:true,status:true,acceptedAt:true,handoverNonce:true}}},
    }),
    mother?[]:prisma.asapShipment.findMany({
      where:{...(customer?{senderId:user.id}:{courierId:agent!.id}),
        OR:[{status:{in:["ACCEPTED","PICKED_UP"]}},...(!rider||!acceptedOnly?[{status:"OFFERED" as const,offerEndsAt:{gt:now}}]:[])]},
      orderBy:{createdAt:"desc"},take:5,select:{id:true,status:true},
    }),
    mother?[]:prisma.scoofooBooking.findMany({
      where:{...(customer?{guardianId:user.id}:{courierId:agent!.id}),
        status:{in:["REQUESTED","CONFIRMED","READY","PICKED_UP","LATE"]}},
      orderBy:{arrivalDeadline:"asc"},take:5,select:{id:true,status:true,arrivalDeadline:true},
    }),
  ]);
  return [
    ...orders.map(order=>{
      const pendingOffer=rider&&order.delivery?.status==="ASSIGNED"&&!order.delivery.acceptedAt;
      const target=pendingOffer?notificationTarget("DELIVERY_AGENT",{...order,offeredToRider:true}):null;
      const [pending]=order.payments;
      const ready=order.status==="OUT_FOR_DELIVERY"&&order.delivery?.status==="OUT_FOR_DELIVERY";
      const paymentDuePaise=(customer||rider)&&ready&&isFulfillableCod(order)&&order.paymentStatus==="PENDING"&&order.payments.length===1&&pending?.currency.trim()==="INR"&&!pending.weeklyPaymentId&&["cash_on_delivery","razorpay"].includes(pending.provider)?Math.round(Number(pending.amount)*100):0;
      const paymentReview=customer&&order.paymentStatus==="PENDING"&&order.payments.length===1&&Number(pending?.amount)>0&&!reservationExpired(order,now)&&(!isCashOrder(order.policySnapshot)||paymentDuePaise>0)
        ?{id:isCashOrder(order.policySnapshot)?order.id:order.subscriptionId??order.id,href:isCashOrder(order.policySnapshot)?orderUpdatePath(order.id):order.subscriptionId?"/customer/orders?plans=1#plan-"+order.subscriptionId:(order.productRequest?"/customer/purchases#order-":"/customer/orders#order-")+order.id}:undefined;
      const kitchenAction=mother&&(order.paymentStatus==="CAPTURED"||isFulfillableCod(order))&&indiaDate(order.scheduledFor)===indiaDate(now)&&["ORDER_PLACED","CONFIRMED","PREPARING"].includes(order.status)
        ?order.status==="ORDER_PLACED"?"Accept order":order.status==="CONFIRMED"?"Start cooking":"Ready for courier":undefined;
      const handoverCode=customer&&ready&&order.paymentStatus==="CAPTURED"&&order.delivery?deliveryHandoverCode(order.delivery.id,order.delivery.handoverNonce??"legacy"):undefined;
      return {
        ...(paymentReview?{paymentReview}:{}),...(kitchenAction?{kitchenAction}:{}),...(paymentDuePaise>0?{paymentDuePaise,paymentAudience:customer?"customer" as const:"rider" as const}:{}),...(handoverCode?{handoverCode}:{}),
        ...(mother&&order.status==="DELIVERY_ASSIGNED"&&["ACCEPTED","GOING_TO_PICKUP"].includes(order.delivery?.status??"")?{pickupAvailable:true}:{}),
        id:order.id,title:customer?(order.items.map(item=>item.quantity+" × "+item.mealName).join(", ")||order.kitchen.name):order.kitchen.name,detail:customer?order.kitchen.name:order.items.map(item=>item.quantity+" × "+item.mealName).join(", "),
        status:["PICKED_UP","OUT_FOR_DELIVERY"].includes(order.delivery?.status??"")?order.delivery!.status:order.status,
        scheduledFor:order.scheduledFor.toISOString(),
        paymentStatus:order.paymentStatus==="PENDING"&&isCashOrder(order.policySnapshot)?"Pay on delivery (UPI)":order.paymentStatus,
        href:customer?(order.productRequest&&!order.subscriptionId?"/customer/purchases#order-":"/customer/orders#order-")+order.id:target?.href??orderUpdatePath(order.id),action:target?.action,
      };
    }),
    ...parcels.map(parcel=>({id:parcel.id,title:"ASAP parcel",status:parcel.status,href:rider?"/delivery/dashboard#asap-deliveries":"/asap"})),
    ...school.map(booking=>({id:booking.id,title:"SCOFOO school tiffins",status:booking.status,
      scheduledFor:booking.arrivalDeadline.toISOString(),href:rider?"/delivery/dashboard#school-deliveries":"/school-tiffins"})),
  ];
}
