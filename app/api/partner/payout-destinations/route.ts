import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin,serviceUnavailable } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { lockWallet } from "@/lib/marketplace-rules";
import { readBoundedBody } from "@/lib/request-body";
import { beneficiaryInput } from "@/lib/weekly-payout-policy";
import { payoutConfig,registerBeneficiary } from "@/lib/razorpayx";
export const runtime="nodejs";
export const dynamic="force-dynamic";
async function approvedPartner(){
 const user=await getCurrentUser();
 if(!user||user.status!=="ACTIVE"||!["MOTHER","DELIVERY_AGENT"].includes(user.role))return null;
 const profile=user.role==="MOTHER"?await prisma.motherProfile.findUnique({where:{userId:user.id}}):await prisma.deliveryAgentProfile.findUnique({where:{userId:user.id}});
 return profile?.verificationStatus==="APPROVED"?user:null;
}
const response=(data:object,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(){
 try{
  const user=await approvedPartner();if(!user)return response({error:"Approved partner access required."},403);
  const cfg=payoutConfig(),destinations=await prisma.payoutDestination.findMany({where:{userId:user.id,active:true,...(cfg?{providerScope:cfg.scope}:{})},select:{id:true,kind:true,label:true},orderBy:{createdAt:"desc"}});
  return response({destinations,setupEnabled:Boolean(cfg),transfersEnabled:cfg?.enabled??false});
 }catch{return serviceUnavailable();}
}
export async function POST(request:Request){
 const origin=rejectCrossOrigin(request);if(origin)return origin;
 try{
  const user=await approvedPartner();if(!user)return response({error:"Approved partner access required."},403);
  const cfg=payoutConfig();if(!cfg)return response({error:"Bank and UPI setup is not yet enabled. Contact Paustik."},503);
  const input=beneficiaryInput.safeParse(await readBoundedBody(request,1024).then(JSON.parse).catch(()=>null));
  if(!input.success)return response({error:"Check the account holder, account number and IFSC, or UPI ID."},400);
  const last=await prisma.payoutDestination.findFirst({where:{userId:user.id,createdAt:{gt:new Date(Date.now()-30_000)}}});
  if(last)return response({error:"Please wait 30 seconds before updating details again."},429);
  // Send only to RazorpayX from the server; never store the complete bank/UPI details.
  const registered=await registerBeneficiary(cfg,user,input.data);
  const saved=await prisma.$transaction(async tx=>{
    await lockWallet(tx,user.id);
    // Provider destination stays immutable for already requested payouts.
    await tx.payoutDestination.updateMany({where:{userId:user.id,kind:registered.kind,active:true},data:{active:false}});
    const existing=await tx.payoutDestination.findUnique({where:{providerFundAccountId:registered.providerFundAccountId}});
    if(existing&&(existing.userId!==user.id||existing.providerScope!==registered.providerScope||existing.kind!==registered.kind))throw new Error("DESTINATION_REVIEW");
    return existing?tx.payoutDestination.update({where:{id:existing.id},data:{active:true},select:{id:true,kind:true,label:true}}):tx.payoutDestination.create({data:{userId:user.id,...registered},select:{id:true,kind:true,label:true}});
  });
  return response({destination:saved,message:"Destination registered. Paustik must review it before transfer."},201);
 }catch{return response({error:"Unable to register payment details. Check the details or contact Paustik."},503);}
}
