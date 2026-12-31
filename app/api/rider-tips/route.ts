import {NextResponse} from "next/server";
import {z} from "zod";
import {getCurrentUser} from "@/lib/auth";
import {rejectCrossOrigin} from "@/lib/http";
import {readBoundedBody} from "@/lib/request-body";
import {prisma} from "@/lib/prisma";
import {lockWallet} from "@/lib/marketplace-rules";
import {tipConfig,tipParticipants,tipReasons,recordTipCapture} from "@/lib/rider-tips";
import {razorpayConfig,razorpayRequest,validRazorpaySignature} from "@/lib/razorpay";
import {splitRiderTip} from "@/lib/rider-tip-policy";
const base={deliveryKind:z.enum(["MEAL","ASAP"]),deliveryId:z.string().uuid(),amountPaise:z.number().int().min(100)};
const target={deliveryKind:base.deliveryKind,deliveryId:base.deliveryId};
const schema=z.discriminatedUnion("action",[
 z.object({...base,action:z.literal("request"),reason:z.enum(tipReasons)}).strict(),
 z.object({...base,action:z.literal("pay"),confirmed:z.literal(true)}).strict(),
 z.object({...target,action:z.literal("credit_request"),confirmed:z.literal(true)}).strict(),
 z.object({...target,action:z.literal("status")}).strict(),
 z.object({...target,action:z.literal("confirm"),paymentId:z.string().regex(/^pay_[A-Za-z0-9]+$/),signature:z.string().regex(/^[a-f0-9]{64}$/i)}).strict(),
 z.object({...target,action:z.literal("reconcile")}).strict()
]);
const reply=(data:object,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(request:Request){
 const origin=rejectCrossOrigin(request);if(origin)return origin;
 const user=await getCurrentUser(),cfg=tipConfig();
 if(!user||user.status!=="ACTIVE")return reply({error:"Sign in first."},403);
 if(!cfg)return reply({error:"Rider tips are not enabled."},503);
 const parsed=schema.safeParse(await readBoundedBody(request,1024).then(JSON.parse).catch(()=>null));
 if(!parsed.success||("amountPaise" in parsed.data&&parsed.data.amountPaise>cfg.limit))return reply({error:"Invalid tip amount or request."},400);
 const data=parsed.data,delivery={deliveryKind:data.deliveryKind,deliveryId:data.deliveryId};
 try{
  if(data.action==="credit_request"){
   if(user.role!=="CUSTOMER"||process.env.PAUSTIK_PAY_REFUND_CREDIT!=="true")return reply({error:"Credit unavailable"},403);
   await prisma.$transaction(async tx=>{
    await lockWallet(tx,user.id);
    const parties=await tipParticipants(tx,data.deliveryKind,data.deliveryId);
    if(!parties.payers.includes(user.id)||user.id===parties.riderId)throw Error("FORBIDDEN");
    const claim=await tx.riderTipPayment.updateMany({where:{...delivery,payerId:user.id,riderId:parties.riderId,status:"CAPTURED_HELD",providerMode:cfg.mode,providerRefundId:null,refundRequestedAt:null,testWithdrawalId:null},data:{status:"CREDIT_REQUESTED",refundRequestedAt:new Date()}});
    if(claim.count!==1)throw Error("CHANGED");
   });
   return reply({requested:true});
  }
  if(data.action==="status"||data.action==="confirm"||data.action==="reconcile"){
   const parties=await prisma.$transaction(tx=>tipParticipants(tx,data.deliveryKind,data.deliveryId));
   const rider=user.role==="DELIVERY_AGENT"&&parties.riderId===user.id;
   const payer=["CUSTOMER","MOTHER"].includes(user.role)&&parties.payers.includes(user.id)&&parties.riderId!==user.id;
   if(!rider&&!payer)throw new Error("FORBIDDEN");
   const row=payer?await prisma.riderTipPayment.findUnique({where:{deliveryKind_deliveryId_payerId:{...delivery,payerId:user.id}}}):null;
   if(data.action!=="status"){
    if(!payer||!row?.providerOrderId||row.providerMode!=="test")throw new Error("FORBIDDEN");
    if(data.action==="confirm"){
     const config=razorpayConfig();
     if(!config||!validRazorpaySignature(row.providerOrderId+"|"+data.paymentId,data.signature,config.secret))return reply({error:"Invalid payment signature."},400);
     await recordTipCapture(row.providerOrderId,data.paymentId);
    }else if(row.status==="PENDING"){
     const remote=await razorpayRequest("orders/"+row.providerOrderId+"/payments");
     if(!Array.isArray(remote.items))throw new Error("UNVERIFIED");
     const captures=remote.items.filter((p:{status:string})=>p.status==="captured");
     if(captures.length>1)throw new Error("MULTIPLE_CAPTURES");
     if(captures.length===1)await recordTipCapture(row.providerOrderId,captures[0].id);
    }
   }
   const prior=await prisma.riderTipRequest.findUnique({where:{deliveryKind_deliveryId:delivery},select:{amountPaise:true,reason:true}});
   const payments=await prisma.riderTipPayment.findMany({where:{...delivery,...(rider?{riderId:user.id}:{payerId:user.id})},select:{id:true,status:true,amountPaise:true,riderNetPaise:true,platformSharePaise:true}});
   return reply({request:prior,payments});
  }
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
   return {row:await tx.riderTipPayment.create({data:{...delivery,payerId:user.id,riderId:parties.riderId,amountPaise:data.amountPaise,...splitRiderTip(data.amountPaise),providerMode:cfg.mode}}),created:true};
  });
  const row=result.row;
  if(!result.created){
   if(row.status==="PENDING"&&row.providerOrderId)return reply({id:row.id,orderId:row.providerOrderId,key:cfg.key,amount:row.amountPaise,currency:"INR",riderNetPaise:row.riderNetPaise,platformSharePaise:row.platformSharePaise});
   return reply({id:row.id,status:row.status,message:"Existing tip. Do not create another payment; uncertain creation requires reconciliation."},409);
  }
  // Persist creation intent first. A timeout must never cause a second provider order.
  const remote=await razorpayRequest("orders",{amount:row.amountPaise,currency:"INR",receipt:"tip_"+row.id.replaceAll("-","")});
  if(!/^order_[A-Za-z0-9]+$/.test(remote.id)||remote.amount!==row.amountPaise||remote.currency!=="INR")throw new Error("UNVERIFIED");
  await prisma.riderTipPayment.update({where:{id:row.id},data:{providerOrderId:remote.id,status:"PENDING"}});
  return reply({id:row.id,orderId:remote.id,key:cfg.key,amount:row.amountPaise,currency:"INR",riderNetPaise:row.riderNetPaise,platformSharePaise:row.platformSharePaise},201);
 }catch(e){return reply({error:e instanceof Error&&e.message==="FORBIDDEN"?"Not authorized for this delivery.":"Tip not confirmed; retry only the existing request after reconciliation."},e instanceof Error&&e.message==="FORBIDDEN"?403:409);}
}
