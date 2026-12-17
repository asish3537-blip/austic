import {randomUUID} from "node:crypto";
import {prisma} from "./prisma";
import {lockWallet} from "./marketplace-rules";
import {courierCovers} from "./courier-area";
import {fulfilmentFilter} from "./cod";
import {batchProblem,type DispatchSettings} from "./dispatch-rules";
import {deliveryStop,DispatchError,lockCourier} from "./delivery-batches";
import {sendPendingPush} from "./web-push";

const time=(date:Date)=>date.toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})+" IST";
export async function reserveDelivery(orderId:string,agentId:string,userId:string,policy:DispatchSettings){
 const owner=await prisma.order.findUnique({where:{id:orderId},select:{customerId:true}});
 if(!owner)throw new DispatchError("This delivery is unavailable.");
 await prisma.$transaction(async tx=>{
  await lockWallet(tx,owner.customerId);
  await lockCourier(tx,agentId);
  const agent=await tx.deliveryAgentProfile.findFirst({where:{id:agentId,userId,isAvailable:true,verificationStatus:"APPROVED",user:{status:"ACTIVE"}}});
  const now=Date.now();
  const order=await tx.order.findFirst({where:{id:orderId,...fulfilmentFilter,
   status:{in:["ORDER_PLACED","CONFIRMED","PREPARING","READY_FOR_PICKUP"]},bulkDeliveryRequest:null,
   scheduledFor:{gte:new Date(now-3600000),lte:new Date(now+7*86400000)},
   orderNumber:{not:{startsWith:"TEST-LIFE-"}},courierDeclines:{none:{agentId}}},
   include:{delivery:true,kitchen:true,address:true,items:true}});
  if(!agent||!order||!courierCovers(agent,order.kitchen))throw new DispatchError("This offer is no longer available in your pickup area.");
  if(order.delivery?.agentId===agentId && order.delivery.acceptedAt)return;
  if(order.delivery)throw new DispatchError("The offer changed. Refresh your jobs.");
  const at=order.scheduledFor.getTime(),windowMs=policy.batchWindowMinutes*60000;
  if(at<=now+3600000 && await tx.asapShipment.findFirst({where:{courierId:agentId,businessFeePaise:{gt:0},status:{in:["ACCEPTED","PICKED_UP"]}},select:{id:true}}))throw new DispatchError("Finish your business delivery before reserving this pickup.");
  const nearby=await tx.delivery.findMany({where:{agentId,status:{in:["ASSIGNED","ACCEPTED","GOING_TO_PICKUP","PICKED_UP","OUT_FOR_DELIVERY"]},
   order:{scheduledFor:{gte:new Date(at-windowMs),lte:new Date(at+windowMs)},status:{notIn:["CANCELLED","FAILED","DELIVERED"]}}},
   include:{order:{include:{kitchen:true,address:true,items:true}}}});
  const problem=batchProblem([...nearby.map(d=>deliveryStop(d.id,d.order)),deliveryStop(order.id,order)],agent.mealCapacity,policy);
  if(problem)throw new DispatchError(problem);
  const stamp=new Date();
  const result=await tx.delivery.createMany({data:[{orderId,agentId,status:"ASSIGNED",acceptedAt:stamp,assignedAt:stamp,trackingReference:"PS-"+randomUUID()}],skipDuplicates:true});
  if(result.count!==1)throw new DispatchError("Another rider already accepted or the offer changed.");
  await tx.orderEvent.create({data:{orderId,actorUserId:userId,status:order.status,detail:"Rider reserved the agreed delivery slot."}});
  await tx.notification.createMany({data:[
   {userId,entityId:orderId,title:"Delivery scheduled",body:"Deliver by "+time(order.scheduledFor)+". Collect once the kitchen marks it ready.",kind:"DELIVERY"},
   {userId:order.customerId,entityId:orderId,title:"Rider booked",body:"Your rider has accepted the delivery scheduled for "+time(order.scheduledFor)+".",kind:"DELIVERY"}]});
 });
}

export async function remindRiders(now=new Date()){
 const due=await prisma.delivery.findMany({where:{acceptedAt:{not:null},agentId:{not:null},
  status:{in:["ASSIGNED","ACCEPTED","GOING_TO_PICKUP","PICKED_UP","OUT_FOR_DELIVERY"]},
  order:{...fulfilmentFilter,orderNumber:{not:{startsWith:"TEST-LIFE-"}},status:{notIn:["CANCELLED","FAILED","DELIVERED"]},
   scheduledFor:{gt:now,lte:new Date(now.getTime()+30*60000)}}},
  select:{id:true,agentId:true,orderId:true,agent:{select:{userId:true}},order:{select:{scheduledFor:true}}}});
 const recipients=new Set<string>();
 for(const d of due){
  const userId=d.agent?.userId;
  if(!userId||!d.agentId)continue;
  const agentId=d.agentId;
  await prisma.$transaction(async tx=>{
   await lockCourier(tx,agentId);
   const key={userId,kind:"DELIVERY",entityId:d.orderId,title:"Delivery reminder"};
   if(await tx.notification.findFirst({where:key,select:{id:true}}))return;
   if(!await tx.delivery.count({where:{id:d.id,agentId,acceptedAt:{not:null},status:{notIn:["CANCELLED","FAILED","DELIVERED"]},order:{scheduledFor:d.order.scheduledFor,status:{notIn:["CANCELLED","FAILED","DELIVERED"]}}}}))return;
   await tx.notification.create({data:{...key,body:"Agreed delivery time: "+time(d.order.scheduledFor)+". Check your pickup status in Jobs.",emailPending:false}});
   recipients.add(userId);
  });
 }
 if(recipients.size)await sendPendingPush([...recipients]);
}
