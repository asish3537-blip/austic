import {manualConfig,weeklyRequestAllowed} from "@/lib/manual-upi";
import { scheduleEntityPush } from "@/lib/web-push";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin,serviceUnavailable } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { lockWallet } from "@/lib/marketplace-rules";
import { activePayoutStatuses,blockingPayout,payoutRequestProvider,payoutRolePrefix } from "@/lib/payout-request";
import { readBoundedBody } from "@/lib/request-body";
import { weeklyPayoutCutoff,summarizeEarnings } from "@/lib/weekly-payout-policy";
import { weeklyEarningsWhere } from "@/lib/partner-payout-eligibility";
import { payoutConfig } from "@/lib/razorpayx";

export async function POST(request:Request) {
 const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
 const user=await getCurrentUser();
 if(!user||user.status!=="ACTIVE"||(user.role!=="MOTHER"&&user.role!=="DELIVERY_AGENT"))return NextResponse.json({error:"Active partner access required."},{status:403});
 const payload=z.object({destinationId:z.string().uuid(),expectedNetPaise:z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),reviewOnly:z.literal(true).optional()}).strict().safeParse(await readBoundedBody(request,512).then(JSON.parse).catch(()=>null));
 if(!payload.success)return NextResponse.json({error:"Choose your saved bank account or UPI."},{status:400});
 const cfg=manualConfig()??payoutConfig();if(!cfg)return NextResponse.json({error:"Payout setup is not yet enabled."},{status:503});
 const role=user.role,cutoff=weeklyPayoutCutoff();
 try{
  const payout=await prisma.$transaction(async tx=>{
   await lockWallet(tx,user.id);
   const profile=role==="MOTHER"?await tx.motherProfile.findUnique({where:{userId:user.id},select:{verificationStatus:true}}):await tx.deliveryAgentProfile.findUnique({where:{userId:user.id},select:{verificationStatus:true}});
   if(profile?.verificationStatus!=="APPROVED")throw new Error("VERIFY");
   const dest=await tx.payoutDestination.findFirst({where:{id:payload.data.destinationId,userId:user.id,active:true,providerScope:cfg.scope}});
   if(!dest)throw new Error("DESTINATION");
   const existing=await tx.payout.findMany({where:{userId:user.id,currency:"INR",status:{in:[...activePayoutStatuses]}},select:{idempotencyKey:true,status:true}});
   if(blockingPayout(role,existing))throw new Error("EXISTS");
   if(await tx.payout.findFirst({where:{userId:user.id,status:"PAID",destinationId:null}}))throw new Error("REVIEW");
   const where=weeklyEarningsWhere(user.id,role,cutoff);
   const rows=await tx.earning.findMany({where,select:{id:true,grossAmount:true,commissionAmount:true,netAmount:true},orderBy:{createdAt:"asc"},take:501});
   if(rows.length>500)throw new Error("REVIEW");
   const total=summarizeEarnings(rows);
   if(total.net<100)throw new Error("NO_BALANCE");
   if(payload.data.expectedNetPaise!==undefined&&payload.data.expectedNetPaise!==total.net)throw new Error("CHANGED");
   if(payload.data.reviewOnly){
    // A balance change must never turn a request for help into a payout.
    if(weeklyRequestAllowed(total.net,cfg.limit))throw new Error("CHANGED");
    const admins=await tx.user.findMany({where:{role:"ADMIN",status:"ACTIVE"},select:{id:true}});
    if(!admins.length)throw new Error("REVIEW");
    const title="Weekly payout needs finance review";
    const prior=await tx.notification.findMany({where:{kind:"PAYOUT",title,entityId:user.id,createdAt:{gte:cutoff}},select:{userId:true}});
    const fresh=admins.filter(a=>!prior.some(n=>n.userId===a.id));
    if(fresh.length)await tx.notification.createMany({data:fresh.map(a=>({userId:a.id,kind:"PAYOUT",entityId:user.id,title,emailPending:false,
     body:(role==="MOTHER"?"Mother Kitchen":"Delivery partner")+" · "+user.name+" · ₹"+(total.net/100).toFixed(2)+" above the weekly limit. Review earnings for partner "+user.id+". No funds reserved."}))});
    return {reviewOnly:true as const};
   }
   if(!weeklyRequestAllowed(total.net,cfg.limit))throw new Error("LIMIT");
   const payout=await tx.payout.create({data:{userId:user.id,amount:total.net/100,grossAmount:total.gross/100,commissionAmount:total.commission/100,weekCutoff:cutoff,destinationId:dest.id,providerScope:cfg.scope,currency:"INR",status:"PENDING",provider:payoutRequestProvider,idempotencyKey:payoutRolePrefix(role)+randomUUID()}});
   const reserved=await tx.earning.updateMany({where:{...where,id:{in:rows.map(r=>r.id)}},data:{payoutId:payout.id}});
   if(reserved.count!==rows.length)throw new Error("REVIEW");
   const admins=await tx.user.findMany({where:{role:"ADMIN",status:"ACTIVE"},select:{id:true}});
   await tx.notification.createMany({data:admins.map(a=>({userId:a.id,kind:"PAYOUT",entityId:payout.id,title:"Weekly payout requested",body:role==="MOTHER"?"A Mother Kitchen payout is ready for review.":"A delivery partner payout is ready for review.",emailPending:false}))});
   return payout;
  });
  if("reviewOnly" in payout)return NextResponse.json({reviewOnly:true},{status:202});
  scheduleEntityPush([payout.id]);
  return NextResponse.json({id:payout.id,status:payout.status,message:"Weekly payout requested. Paustik will review the net earning and destination before sending funds."},{status:201});
 }catch(e){
  const code=e instanceof Error?e.message:"";
  const messages:Record<string,string>={CHANGED:"Balance changed. Review earnings again.",LIMIT:"Above the weekly limit. No request was created. Your earnings are unchanged. Contact Paustik Finance through Help & support.",VERIFY:"Your partner profile needs approval first.",EXISTS:"You already have a payout under review.",DESTINATION:"Choose an active payout destination.",NO_BALANCE:"No eligible earnings from completed weeks. Earnings must be reconciled first.",REVIEW:"This payout needs manual reconciliation.",INVALID_AMOUNT:"The earning totals need review."};
  return messages[code]?NextResponse.json({error:messages[code]},{status:409}):serviceUnavailable();
 }
}
