import {NextResponse} from "next/server";
import {z} from "zod";
import {getCurrentUser} from "@/lib/auth";
import {rejectCrossOrigin} from "@/lib/http";
import {readBoundedBody} from "@/lib/request-body";
import {prisma} from "@/lib/prisma";
import {lockWallet} from "@/lib/marketplace-rules";
import {tipConfig,tipParticipants,tipReasons} from "@/lib/rider-tips";
import {razorpayRequest} from "@/lib/razorpay";
const base={deliveryKind:z.enum(["MEAL","ASAP"]),deliveryId:z.string().uuid(),amountPaise:z.number().int().min(100)};
const schema=z.discriminatedUnion("action",[z.object({...base,action:z.literal("request"),reason:z.enum(tipReasons)}).strict(),z.object({...base,action:z.literal("pay"),confirmed:z.literal(true)}).strict()]);
const reply=(data:object,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(request:Request){
 const origin=rejectCrossOrigin(request);if(origin)return origin;
 const user=await getCurrentUser(),cfg=tipConfig();
 if(!user||user.status!=="ACTIVE")return reply({error:"Sign in first."},403);
 if(!cfg)return reply({error:"Rider tips are not enabled."},503);
 const parsed=schema.safeParse(await readBoundedBody(request,1024).then(JSON.parse).catch(()=>null));
 if(!parsed.success||parsed.data.amountPaise>cfg.limit)return reply({error:"Invalid tip amount or request."},400);
 const data=parsed.data,delivery={deliveryKind:data.deliveryKind,deliveryId:data.deliveryId};
 try{
  if(data.action==="request"){
   const row=await prisma.$transaction(async tx=>{
    await lockWallet(tx,user.id);
    const parties=await tipParticipants(tx,data.deliveryKind,data.deliveryId);
    if(user.role!=="DELIVERY_AGENT"||parties.riderId!==user.id)throw new Error("FORBIDDEN");
    const prior=await tx.riderTipRequest.findUnique({where:{deliveryKind_deliveryId:delivery}});
    if(prior){if(prior.riderId!==user.id||prior.amountPaise!==data.amountPaise||prior.reason!==data.reason)throw new Error("EXISTS");return prior;}
    return tx.riderTipRequest.create({data:{...delivery,riderId:user.id,amountPaise:data.amountPaise,reason:data.reason}});
   });
   return reply({id:row.id,status:"REQUESTED",message:"Optional tip request recorded."});
  }
  const result=await prisma.$transaction(async tx=>{
   await lockWallet(tx,user.id);
   const parties=await tipParticipants(tx,data.deliveryKind,data.deliveryId);
   if(!["CUSTOMER","MOTHER"].includes(user.role)||!parties.payers.includes(user.id)||parties.riderId===user.id)throw new Error("FORBIDDEN");
   const prior=await tx.riderTipPayment.findUnique({where:{deliveryKind_deliveryId_payerId:{...delivery,payerId:user.id}}});
   if(prior){if(prior.amountPaise!==data.amountPaise||prior.riderId!==parties.riderId)throw new Error("EXISTS");return {row:prior,created:false};}
   return {row:await tx.riderTipPayment.create({data:{...delivery,payerId:user.id,riderId:parties.riderId,amountPaise:data.amountPaise,providerMode:cfg.mode}}),created:true};
  });
  const row=result.row;
  if(!result.created){
   if(row.status==="PENDING"&&row.providerOrderId)return reply({id:row.id,orderId:row.providerOrderId,key:cfg.key,amount:row.amountPaise,currency:"INR"});
   return reply({id:row.id,status:row.status,message:"Existing tip. Do not create another payment; uncertain creation requires reconciliation."},409);
  }
  // Persist creation intent first. A timeout must never cause a second provider order.
  const remote=await razorpayRequest("orders",{amount:row.amountPaise,currency:"INR",receipt:"tip_"+row.id.replaceAll("-","")});
  if(!/^order_[A-Za-z0-9]+$/.test(remote.id)||remote.amount!==row.amountPaise||remote.currency!=="INR")throw new Error("UNVERIFIED");
  await prisma.riderTipPayment.update({where:{id:row.id},data:{providerOrderId:remote.id,status:"PENDING"}});
  return reply({id:row.id,orderId:remote.id,key:cfg.key,amount:row.amountPaise,currency:"INR"},201);
 }catch(e){return reply({error:e instanceof Error&&e.message==="FORBIDDEN"?"Not authorized for this delivery.":"Tip not confirmed; retry only the existing request after reconciliation."},e instanceof Error&&e.message==="FORBIDDEN"?403:409);}
}
