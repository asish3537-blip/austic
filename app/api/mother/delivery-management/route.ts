import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rejectCrossOrigin, serviceUnavailable } from "@/lib/http";
import { lockWallet } from "@/lib/marketplace-rules";
import { courierCovers } from "@/lib/courier-area";
import { lockCourier, DispatchError } from "@/lib/delivery-batches";
import { linkedOrderParties } from "@/lib/workspace-order-eligibility";
import { fulfilmentFilter } from "@/lib/cod";
import { serviceDay } from "@/lib/meal-dispatch-day";
import { scheduleEntityPush } from "@/lib/web-push";
import { scheduleCourierOffers } from "@/lib/courier-offers";
import { MAX_KITCHEN_DELIVERY_PAISE, PREFERRED_OFFER_MINUTES,preferredOfferOpen } from "@/lib/kitchen-delivery-policy";

const action=z.discriminatedUnion("action",[
 z.object({action:z.literal("fee"),feePaise:z.number().int().min(0).max(MAX_KITCHEN_DELIVERY_PAISE).nullable()}),
 z.object({action:z.literal("save"),agentId:z.string().uuid()}),
 z.object({action:z.literal("remove"),agentId:z.string().uuid()}),
 z.object({action:z.literal("offer"),agentId:z.string().uuid(),orderId:z.string().uuid()}),
 z.object({action:z.literal("release"),orderId:z.string().uuid()}),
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
  return NextResponse.json({feePaise:kitchen.deliveryFeePaise,riders:rows.map(({agent})=>({id:agent.id,name:agent.user.name,available:agent.verificationStatus==="APPROVED"&&agent.user.status==="ACTIVE"&&courierCovers(agent,kitchen)}))},{headers});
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
  if(x.action==="fee"||x.action==="save"||x.action==="remove"){
   await prisma.$transaction(async tx=>{
    // Serializes the bounded favourites list and fee settings for this kitchen.
    await tx.$queryRaw`SELECT id FROM paustik_marketplace.kitchens WHERE id=${kitchen.id}::uuid FOR UPDATE`;
    const current=await tx.kitchen.findFirst({where:{id:kitchen.id,mother:{userId:user.id},verificationStatus:"APPROVED"}});
    if(!current)throw new DispatchError("Kitchen approval required.");
    if(x.action==="fee"){await tx.kitchen.update({where:{id:kitchen.id},data:{deliveryFeePaise:x.feePaise}});return;}
    const key={kitchenId:kitchen.id,agentId:x.agentId};
    if(x.action==="remove"){await tx.kitchenFavouriteRider.deleteMany({where:key});return;}
    const agent=await tx.deliveryAgentProfile.findFirst({where:{id:x.agentId,verificationStatus:"APPROVED",user:{status:"ACTIVE",email:{not:{endsWith:"@paustik.invalid"}}}},select:{id:true,userId:true}});
    if(!agent)throw new DispatchError("Enter the code shared by an approved delivery partner.");
    const parties=await linkedOrderParties(agent.userId,tx);
    if(parties.mothers.includes(kitchen.motherId))throw new DispatchError("Use a separate approved rider, not your own linked account.");
    if(await tx.kitchenFavouriteRider.findUnique({where:{kitchenId_agentId:key}}))return;
    if(await tx.kitchenFavouriteRider.count({where:{kitchenId:kitchen.id}})>=30)throw new DispatchError("Remove a favourite before adding another.");
    await tx.kitchenFavouriteRider.create({data:key});
   });
   return NextResponse.json({saved:true},{headers});
  }
  await prisma.$transaction(async tx=>{
   const owner=await tx.order.findFirst({where:{id:x.orderId,kitchenId:kitchen.id,motherId:kitchen.motherId},select:{customerId:true}});
   if(!owner)throw new DispatchError("Order not found.");
   await lockWallet(tx,owner.customerId);
   if(x.action==="offer")await lockCourier(tx,x.agentId);
   const now=new Date();
   const order=await tx.order.findFirst({where:{id:x.orderId,kitchenId:kitchen.id,motherId:kitchen.motherId,...fulfilmentFilter,
     status:"READY_FOR_PICKUP",bulkDeliveryRequest:null,scheduledFor:serviceDay(now.getTime()),orderNumber:{not:{startsWith:"TEST-"}}},include:{kitchen:true,delivery:true}});
   if(!order?.delivery||order.delivery.status!=="ASSIGNED"||order.delivery.acceptedAt||order.delivery.agentId)throw new DispatchError("Only unaccepted, ready deliveries can be requested.");
   if(x.action==="release"){
    const result=await tx.delivery.updateMany({where:{id:order.delivery.id,status:"ASSIGNED",acceptedAt:null,agentId:null,kitchenOfferAgentId:{not:null}},data:{kitchenOfferAgentId:null,kitchenOfferExpiresAt:null}});
    if(result.count!==1)throw new DispatchError("No pending kitchen request. The rider may already have accepted.");
    return;
   }
   const saved=await tx.kitchenFavouriteRider.findUnique({where:{kitchenId_agentId:{kitchenId:kitchen.id,agentId:x.agentId}},include:{agent:{include:{user:{select:{status:true}}}}}});
   if(!saved||saved.agent.verificationStatus!=="APPROVED"||saved.agent.user.status!=="ACTIVE"||!courierCovers(saved.agent,order.kitchen))throw new DispatchError("Choose a saved, online rider who covers your kitchen.");
   const parties=await linkedOrderParties(saved.agent.userId,tx);
   if(parties.customers.includes(order.customerId)||parties.mothers.includes(order.motherId))throw new DispatchError("This rider cannot deliver an order involving their own account.");
   if(await tx.courierOfferDecline.findUnique({where:{agentId_orderId:{agentId:x.agentId,orderId:x.orderId}}}))throw new DispatchError("That rider already declined this order.");
   if(preferredOfferOpen(order.delivery,now))throw new DispatchError("A rider request or assignment is already active.");
   const expires=new Date(now.getTime()+PREFERRED_OFFER_MINUTES*60000);
   const held=await tx.delivery.updateMany({where:{id:order.delivery.id,status:"ASSIGNED",acceptedAt:null,agentId:null,OR:[{kitchenOfferAgentId:null},{kitchenOfferExpiresAt:null},{kitchenOfferExpiresAt:{lte:now}}]},data:{kitchenOfferAgentId:x.agentId,kitchenOfferExpiresAt:expires}});
   if(held.count!==1)throw new DispatchError("Delivery changed. Refresh the order.");
   await tx.notification.create({data:{userId:saved.agent.userId,entityId:order.id,kind:"DELIVERY",title:"Kitchen requested you",body:order.kitchen.name+" · Review the delivery in Jobs within five minutes. Accept to confirm.",emailPending:false}});
  });
  if(x.action==="release")scheduleCourierOffers([x.orderId],{reofferAt:new Date().toISOString()});else scheduleEntityPush([x.orderId]);
  return NextResponse.json({saved:true},{headers});
 }catch(e){if(e instanceof DispatchError)return NextResponse.json({error:e.message},{status:409});console.error("Kitchen delivery change failed",e instanceof Error?e.name:"");return serviceUnavailable();}
}
