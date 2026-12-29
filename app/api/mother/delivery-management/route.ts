import {normalizeRiderShareCode,resolveRiderShareCode} from "@/lib/rider-share-code";
import {MAX_BATCH_ORDERS} from "@/lib/dispatch-rules";
import {loadDispatchPolicy} from "@/lib/dispatch-policy";
import {createHash,randomBytes} from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rejectCrossOrigin, serviceUnavailable } from "@/lib/http";
import { lockWallet } from "@/lib/marketplace-rules";
import { courierCovers } from "@/lib/courier-area";
import { lockCourier, DispatchError, assertBatchCapacity } from "@/lib/delivery-batches";
import { linkedOrderParties } from "@/lib/workspace-order-eligibility";
import { fulfilmentFilter } from "@/lib/cod";
import { serviceDay } from "@/lib/meal-dispatch-day";
import { scheduleEntityPush } from "@/lib/web-push";
import { scheduleCourierOffers } from "@/lib/courier-offers";
import { MAX_KITCHEN_DELIVERY_PAISE, MIN_KITCHEN_DELIVERY_PAISE,validKitchenFee,PREFERRED_OFFER_MINUTES,preferredOfferOpen } from "@/lib/kitchen-delivery-policy";

const action=z.discriminatedUnion("action",[
 z.object({action:z.literal("fee"),feePaise:z.number().int().min(0).max(MAX_KITCHEN_DELIVERY_PAISE).nullable().refine(validKitchenFee),perKmPaise:z.number().int().min(1).max(MAX_KITCHEN_DELIVERY_PAISE).nullable().optional()}),
 z.object({action:z.literal("fleet"),ownFleet:z.boolean()}),
 z.object({action:z.literal("invite"),email:z.string().trim().email().max(254)}),
 z.object({action:z.literal("save"),agentId:z.string().max(36).transform(value=>z.string().uuid().safeParse(value.trim()).success?value.trim():normalizeRiderShareCode(value)).pipe(z.union([z.string().uuid(),z.string().regex(/^S\d{6}[A-Z]$/)]))}),
 z.object({action:z.literal("remove"),agentId:z.string().uuid()}),
 z.object({action:z.literal("offer"),agentId:z.string().uuid(),orderId:z.string().uuid()}),
 z.object({action:z.literal("release"),orderId:z.string().uuid()}),
 z.object({action:z.literal("offerGroup"),agentId:z.string().uuid(),orderIds:z.array(z.string().uuid()).min(2).max(MAX_BATCH_ORDERS)}),
]);
const headers={"Cache-Control":"private, no-store"};
async function kitchenForUser(){
 const user=await getCurrentUser();
 if(!user||user.role!=="MOTHER"||user.status!=="ACTIVE")return null;
 const kitchen=await prisma.kitchen.findFirst({where:{mother:{userId:user.id},verificationStatus:"APPROVED"}});
 return kitchen?{user,kitchen}:null;
}
export async function GET(){
 try{
  const context=await kitchenForUser();
  if(!context)return NextResponse.json({error:"Approved mother kitchen required."},{status:403});
  const {kitchen}=context;
  const rows=await prisma.kitchenFavouriteRider.findMany({where:{kitchenId:kitchen.id},orderBy:{createdAt:"desc"},take:30,include:{agent:{include:{user:{select:{name:true,status:true}}}}}});
  const own=await prisma.deliveryAgentProfile.findMany({where:{fleetKitchenId:kitchen.id},include:{user:{select:{name:true,status:true}}},orderBy:{createdAt:"desc"},take:100});
  const view=(agent:typeof own[number])=>({id:agent.id,name:agent.user.name,own:agent.fleetKitchenId===kitchen.id,approved:agent.verificationStatus==="APPROVED"&&agent.user.status==="ACTIVE",available:agent.verificationStatus==="APPROVED"&&agent.user.status==="ACTIVE"&&courierCovers(agent,kitchen)});
  return NextResponse.json({feePaise:kitchen.deliveryFeePaise,perKmPaise:kitchen.deliveryPerKmPaise,ownFleet:kitchen.ownFleet,riders:[...own.map(view),...rows.filter(({agent})=>agent.fleetKitchenId===null).map(({agent})=>view(agent))]},{headers});
 }catch(e){console.error("Kitchen delivery settings failed",e instanceof Error?e.name:"");return serviceUnavailable();}
}
export async function POST(request:Request){
 const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
 const parsed=action.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"Choose a valid delivery setting or rider."},{status:400});
 try{
  const context=await kitchenForUser();
  if(!context)return NextResponse.json({error:"Approved mother kitchen required."},{status:403});
  const {user,kitchen}=context,x=parsed.data;
  if(x.action==="fee"||x.action==="save"||x.action==="remove"||x.action==="fleet"||x.action==="invite"){
   const inviteCode=await prisma.$transaction(async tx=>{
    // Serializes the bounded favourites list and fee settings for this kitchen.
    await tx.$queryRaw`SELECT id FROM paustik_marketplace.kitchens WHERE id=${kitchen.id}::uuid FOR UPDATE`;
    const current=await tx.kitchen.findFirst({where:{id:kitchen.id,mother:{userId:user.id},verificationStatus:"APPROVED"}});
    if(!current)throw new DispatchError("Kitchen approval required.");
    if(x.action==="fee"){
     if(x.perKmPaise!=null&&(x.feePaise==null||x.feePaise<MIN_KITCHEN_DELIVERY_PAISE))throw new DispatchError("Distance pricing needs a base fee of at least ₹9.");
     await tx.kitchen.update({where:{id:kitchen.id},data:{deliveryFeePaise:x.feePaise,deliveryPerKmPaise:x.perKmPaise??null}});return;
    }
    if(x.action==="fleet"){
     if(x.ownFleet&&!await tx.deliveryAgentProfile.count({where:{fleetKitchenId:kitchen.id,verificationStatus:"APPROVED",user:{status:"ACTIVE"}}}))throw new DispatchError("Register and approve at least one kitchen rider first.");
     await tx.kitchen.update({where:{id:kitchen.id},data:{ownFleet:x.ownFleet}});return;
    }
    if(x.action==="invite"){
     if(await tx.kitchenRiderInvite.count({where:{kitchenId:kitchen.id,expiresAt:{gt:new Date()},usedAt:null}})>=30)throw new DispatchError("Too many active invitations.");
     const code=randomBytes(24).toString("hex");
     await tx.kitchenRiderInvite.create({data:{tokenHash:createHash("sha256").update(code).digest("hex"),kitchenId:kitchen.id,email:x.email.toLowerCase(),expiresAt:new Date(Date.now()+48*3600000)}});
     return code;
    }
    if(x.action==="remove"){await tx.kitchenFavouriteRider.deleteMany({where:{kitchenId:kitchen.id,agentId:x.agentId}});return;}
    const agentId=/^S\d{6}[A-Z]$/.test(x.agentId)?await resolveRiderShareCode(tx,x.agentId):x.agentId;
    if(!agentId)throw new DispatchError("Rider code not found or ambiguous. Recheck the code or contact support.");
    const key={kitchenId:kitchen.id,agentId};
    const agent=await tx.deliveryAgentProfile.findFirst({where:{id:agentId,fleetKitchenId:null,verificationStatus:"APPROVED",user:{status:"ACTIVE",email:{not:{endsWith:"@paustik.invalid"}}}},select:{id:true,userId:true}});
    if(!agent)throw new DispatchError("Enter the code shared by an approved delivery partner.");
    const parties=await linkedOrderParties(agent.userId,tx);
    if(parties.mothers.includes(kitchen.motherId))throw new DispatchError("Use a separate approved rider, not your own linked account.");
    if(await tx.kitchenFavouriteRider.findUnique({where:{kitchenId_agentId:key}}))return;
    if(await tx.kitchenFavouriteRider.count({where:{kitchenId:kitchen.id}})>=30)throw new DispatchError("Remove a favourite before adding another.");
    await tx.kitchenFavouriteRider.create({data:key});
   });
   return NextResponse.json({saved:true,...(inviteCode?{inviteCode}:{})},{headers});
  }
  const ids=x.action==="offerGroup"?[...new Set(x.orderIds)].sort():[x.orderId];
  if(x.action==="offerGroup"&&ids.length!==x.orderIds.length)throw new DispatchError("Choose distinct orders.");
  const policy=x.action!=="release"?await loadDispatchPolicy():null;
  await prisma.$transaction(async tx=>{
   const owners=await tx.order.findMany({where:{id:{in:ids},kitchenId:kitchen.id,motherId:kitchen.motherId},select:{customerId:true}});
   if(owners.length!==ids.length)throw new DispatchError("Order not found.");
   for(const customerId of [...new Set(owners.map(o=>o.customerId))].sort())await lockWallet(tx,customerId);
   if(x.action!=="release")await lockCourier(tx,x.agentId);
   const now=new Date();
   const orders=await tx.order.findMany({where:{id:{in:ids},kitchenId:kitchen.id,motherId:kitchen.motherId,...fulfilmentFilter,
     status:"READY_FOR_PICKUP",bulkDeliveryRequest:null,scheduledFor:serviceDay(now.getTime()),orderNumber:{not:{startsWith:"TEST-"}}},include:{kitchen:true,delivery:true,address:true,items:true}});
   if(orders.length!==ids.length||orders.some(o=>!o.delivery||o.delivery.status!=="ASSIGNED"||o.delivery.acceptedAt||o.delivery.agentId))throw new DispatchError("Only unaccepted, ready deliveries can be requested.");
   if(x.action==="release"){
    const result=await tx.delivery.updateMany({where:{id:orders[0].delivery!.id,status:"ASSIGNED",acceptedAt:null,agentId:null,kitchenOfferAgentId:{not:null}},data:{kitchenOfferAgentId:null,kitchenOfferExpiresAt:null}});
    if(result.count!==1)throw new DispatchError("No pending kitchen request. The rider may already have accepted.");
    return;
   }
   if(orders.some(o=>o.ownFleet!==orders[0].ownFleet))throw new DispatchError("Choose orders with the same delivery team.");
   const saved=orders[0].ownFleet?{agent:await tx.deliveryAgentProfile.findFirst({where:{id:x.agentId,fleetKitchenId:kitchen.id},include:{user:{select:{status:true}}}})}:await tx.kitchenFavouriteRider.findUnique({where:{kitchenId_agentId:{kitchenId:kitchen.id,agentId:x.agentId}},include:{agent:{include:{user:{select:{status:true}}}}}});
   if(!saved?.agent||(!orders[0].ownFleet&&saved.agent.fleetKitchenId!==null)||saved.agent.verificationStatus!=="APPROVED"||saved.agent.user.status!=="ACTIVE"||!courierCovers(saved.agent,kitchen))throw new DispatchError("Choose a saved, online rider who covers your kitchen.");
   const parties=await linkedOrderParties(saved.agent.userId,tx);
   if(orders.some(o=>parties.customers.includes(o.customerId)||parties.mothers.includes(o.motherId)))throw new DispatchError("This rider cannot deliver an order involving their own account.");
   if(await tx.courierOfferDecline.count({where:{agentId:x.agentId,orderId:{in:ids}}}))throw new DispatchError("That rider already declined an order.");
   if(orders.some(o=>preferredOfferOpen(o.delivery!,now)))throw new DispatchError("A rider request or assignment is already active.");
   if(policy)await assertBatchCapacity(tx,x.agentId,orders.map(order=>({id:order.delivery!.id,order})),saved.agent.mealCapacity,policy);
   const expires=new Date(now.getTime()+PREFERRED_OFFER_MINUTES*60000);
   for(const order of orders){
    const held=await tx.delivery.updateMany({where:{id:order.delivery!.id,status:"ASSIGNED",acceptedAt:null,agentId:null,OR:[{kitchenOfferAgentId:null},{kitchenOfferExpiresAt:null},{kitchenOfferExpiresAt:{lte:now}}]},data:{kitchenOfferAgentId:x.agentId,kitchenOfferExpiresAt:expires}});
    if(held.count!==1)throw new DispatchError("Delivery changed. Refresh the order.");
    await tx.notification.create({data:{userId:saved.agent.userId,entityId:order.id,kind:"DELIVERY",title:"Kitchen requested you",body:order.kitchen.name+" · Review the delivery in Jobs within five minutes. Accept to confirm.",emailPending:false}});
   }
  });
  if(x.action==="release")scheduleCourierOffers(ids,{reofferAt:new Date().toISOString()});else scheduleEntityPush(ids);
  return NextResponse.json({saved:true},{headers});
 }catch(e){if(e instanceof DispatchError)return NextResponse.json({error:e.message},{status:409});console.error("Kitchen delivery change failed",e instanceof Error?e.name:"");return serviceUnavailable();}
}
