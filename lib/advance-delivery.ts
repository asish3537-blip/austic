import {serviceDay,participantWindow} from "@/lib/meal-dispatch-day";
import {linkedOrderParties} from "@/lib/workspace-order-eligibility";
import {randomUUID} from "node:crypto";
import {prisma} from "./prisma";
import {lockWallet} from "./marketplace-rules";
import {courierCovers} from "./courier-area";
import {fulfilmentFilter, isCashOrder, isQrPlan} from "./cod";
import {MEAL_DELIVERY_REMINDER_MINUTES} from "./service-windows";
import {batchProblem,type DispatchSettings} from "./dispatch-rules";
import {deliveryStop,DispatchError,lockCourier} from "./delivery-batches";
import {sendPendingOrderEmails} from "./order-email";
import {paidMealReminderTitle} from "./meal-reminder-email";
import {sendPendingPush} from "./web-push";
import type {Prisma} from "@/app/generated/prisma/client";

const time=(date:Date)=>date.toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})+" IST";
const upcomingWindow = (now:Date) => ({gt:now,lte:new Date(now.getTime()+MEAL_DELIVERY_REMINDER_MINUTES*60_000)});
export async function reserveDelivery(orderId:string,agentId:string,userId:string,policy:DispatchSettings){
 const owner=await prisma.order.findUnique({where:{id:orderId},select:{customerId:true}});
 if(!owner)throw new DispatchError("This delivery is unavailable.");
 await prisma.$transaction(async tx=>{
  await lockWallet(tx,owner.customerId);
  await lockCourier(tx,agentId);
  const agent=await tx.deliveryAgentProfile.findFirst({where:{id:agentId,userId,isAvailable:true,verificationStatus:"APPROVED",user:{status:"ACTIVE"}}});
  const parties=await linkedOrderParties(userId,tx);
  const now=Date.now();
  const order=await tx.order.findFirst({where:{id:orderId,...parties.orderFilter,...fulfilmentFilter,
   status:{in:["CONFIRMED","PREPARING","READY_FOR_PICKUP"]},bulkDeliveryRequest:null,
   scheduledFor:serviceDay(now),
   orderNumber:{not:{startsWith:"TEST-LIFE-"}},courierDeclines:{none:{agentId}}},
   include:{delivery:true,kitchen:true,address:true,items:true}});
  if(!agent||agent.fleetKitchenId||!order||order.ownFleet||!courierCovers(agent,order.kitchen))throw new DispatchError("This offer is no longer available in your pickup area.");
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
 const eligible = {acceptedAt:{not:null},agentId:{not:null},
  status:{in:["ASSIGNED","ACCEPTED","GOING_TO_PICKUP","PICKED_UP","OUT_FOR_DELIVERY"]},
  order:{...fulfilmentFilter,orderNumber:{not:{startsWith:"TEST-LIFE-"}},status:{notIn:["CANCELLED","FAILED","DELIVERED"]},
   scheduledFor:upcomingWindow(now)}} satisfies Prisma.DeliveryWhereInput;
 const due=await prisma.delivery.findMany({where:eligible,
  select:{id:true,agentId:true,orderId:true,agent:{select:{userId:true}}}});
 const recipients=new Set<string>();
 for(const d of due){
  const userId=d.agent?.userId;
  if(!userId||!d.agentId)continue;
  const agentId=d.agentId;
  const pending=await prisma.$transaction(async tx=>{
   await lockCourier(tx,agentId);
   const delivery=await tx.delivery.findFirst({where:{...eligible,id:d.id,agentId},select:{order:{select:{scheduledFor:true,policySnapshot:true}}}});
   if(!delivery)return false;
   const snapshot=delivery.order.policySnapshot;
   if(snapshot && typeof snapshot==="object" && "testRecord" in snapshot && snapshot.testRecord===true)return false;
   const key={userId,kind:"DELIVERY",entityId:d.orderId,title:"Delivery reminder"};
   const reminder=await tx.notification.findFirst({where:key,select:{readAt:true}});
   if(reminder)return reminder.readAt===null;
   await tx.notification.create({data:{...key,body:"Agreed delivery time: "+time(delivery.order.scheduledFor)+". Check your pickup status in Jobs.",emailPending:false}});
   return true;
  });
  // The device cursor prevents duplicate pushes and lets a failed send retry on the next scheduled check.
  if(pending)recipients.add(userId);
 }
 if(recipients.size)await sendPendingPush([...recipients]);
}

export async function remindMealParticipants(now = new Date()) {
 const matching = {
  status: { in: ["ORDER_PLACED","CONFIRMED","ASSIGNED_TO_MOTHER","PREPARING","READY_FOR_PICKUP","DELIVERY_ASSIGNED"] as const },
  orderNumber: { not: { startsWith: "TEST-LIFE-" } },
  scheduledFor: participantWindow(now),
  productRequest: null,
  customer: { status: "ACTIVE" as const, email: { not: { endsWith: "@paustik.invalid" } } },
 };
 const due = await prisma.order.findMany({
  where: { ...matching, status:{in:[...matching.status.in]} },
  orderBy: { scheduledFor: "asc" },
  select: { id:true, customerId:true },
 });
 const recipients = new Set<string>();
 for (const {id, customerId} of due) {
  const received = await prisma.$transaction(async tx => {
   await lockWallet(tx,customerId);
   const order = await tx.order.findFirst({
    where:{id, ...matching, status:{in:[...matching.status.in]}},
    select:{paymentStatus:true,policySnapshot:true,orderNumber:true,subscriptionId:true,scheduledFor:true,kitchen:{select:{name:true}},mother:{select:{user:{select:{id:true,status:true}}}},
     payments:{where:{status:"PENDING",amount:{gt:0}},select:{id:true}}},
   });
   if (!order || (order.policySnapshot && typeof order.policySnapshot === "object" && "testRecord" in order.policySnapshot && order.policySnapshot.testRecord === true)) return [];
   const alerts: {userId:string;kind:"PAYMENT"|"ORDER";title:string;body:string;emailPending?:boolean}[]=[];
   if (order.paymentStatus === "PENDING" && !isCashOrder(order.policySnapshot) && order.payments.length > 0) {
    alerts.push({userId:customerId,kind:"PAYMENT",title:"Payment still due",body:"Open your order to review the unpaid balance for "+time(order.scheduledFor)+"."});
   } else if (order.paymentStatus==="PENDING" && isQrPlan(order) && order.payments.length===1) {
    alerts.push({userId:customerId,kind:"ORDER",title:"Pay on delivery",body:order.kitchen.name+" · QR payment required at handover for "+time(order.scheduledFor)+"."});
    if(order.mother.user.status==="ACTIVE")alerts.push({userId:order.mother.user.id,kind:"ORDER",title:"Upcoming meal preparation",body:"QR payment required at handover. This meal is due at "+time(order.scheduledFor)+"."});
   } else if (order.paymentStatus==="CAPTURED") {
    alerts.push({userId:customerId,kind:"ORDER",title:paidMealReminderTitle,emailPending:false,body:order.kitchen.name+" · Scheduled for "+time(order.scheduledFor)+". Open your order for the latest status."});
    if (order.scheduledFor<serviceDay(now.getTime()).lt && order.mother.user.status === "ACTIVE") alerts.push({userId:order.mother.user.id,kind:"ORDER",title:"Upcoming meal preparation",body:"This order is due at "+time(order.scheduledFor)+". Check your kitchen queue and mark it ready after packing."});
   }
   const notified:string[]=[];
   for (const alert of alerts) {
    const key={userId:alert.userId,kind:alert.kind,entityId:id,title:alert.title};
    if (await tx.notification.findFirst({where:key,select:{id:true}})) continue;
    await tx.notification.create({data:{...key,body:alert.body,emailPending:alert.emailPending??false}});
    notified.push(alert.userId);
   }
   return notified;
  });
  for (const userId of received) recipients.add(userId);
 }
 if (recipients.size) await Promise.allSettled([sendPendingPush([...recipients]),sendPendingOrderEmails([...recipients])]);
}
