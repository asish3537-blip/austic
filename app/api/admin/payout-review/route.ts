import {manualScope} from "@/lib/manual-upi";
import { scheduleEntityPush } from "@/lib/web-push";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin,serviceUnavailable } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { lockWallet } from "@/lib/marketplace-rules";
import { payoutRequestProvider,requestRole } from "@/lib/payout-request";
import { weeklyEarningsWhere } from "@/lib/partner-payout-eligibility";
import { summarizeEarnings,toPaise } from "@/lib/weekly-payout-policy";
import { payoutConfig,payoutPayload } from "@/lib/razorpayx";
import { reconcilePartnerPayout,sendApprovedPayout } from "@/lib/partner-payout-transfer";
import { readBoundedBody } from "@/lib/request-body";
const schema=z.object({id:z.string().uuid(),action:z.enum(["release-earning","approve-request","reject-request","reconcile-request"]),confirmed:z.literal(true),providerId:z.string().regex(/^pout_[A-Za-z0-9]+$/).optional()}).strict();
export async function POST(request:Request){
 const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
 const admin=await getCurrentUser();if(!admin||admin.role!=="ADMIN"||admin.status!=="ACTIVE")return NextResponse.json({error:"Active admin access required."},{status:403});
 const parsed=schema.safeParse(await readBoundedBody(request,1024).then(JSON.parse).catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Confirm the review action."},{status:400});
 const {id,action,providerId}=parsed.data;
 try{
  if(action==="reconcile-request"){
   const status=await reconcilePartnerPayout(id,providerId);
   scheduleEntityPush([id]);
   return NextResponse.json({message:"RazorpayX status reconciled: "+status+". No new transfer was submitted."});
  }
  const cfg=payoutConfig();
  await prisma.$transaction(async tx=>{
   if(action==="release-earning"){
    const earning=await tx.earning.findUnique({where:{id}});if(!earning)throw new Error("CHANGED");
    await lockWallet(tx,earning.userId);
    const role=earning.beneficiaryRole;
    if(role!=="MOTHER"&&role!=="DELIVERY_AGENT")throw new Error("CHANGED");
    const changed=await tx.earning.updateMany({
      where:{...weeklyEarningsWhere(earning.userId,role),id,status:"PENDING"},
      data:{status:"AVAILABLE",availableAt:new Date()},
    });
    if(!changed.count)throw new Error("CHANGED");
    await tx.adminActivityLog.create({data:{adminId:admin.id,entityType:"EARNING",entityId:id,action:"EARNING_RELEASED_AFTER_MANUAL_RECONCILIATION",newValue:{status:"AVAILABLE",amount:Number(earning.netAmount)}}});
    return;
   }
   const preview=await tx.payout.findUnique({where:{id}});if(!preview||preview.provider!==payoutRequestProvider||preview.providerScope===manualScope)throw new Error("CHANGED");
   await lockWallet(tx,preview.userId);
   const payout=await tx.payout.findUniqueOrThrow({where:{id},include:{destination:true,user:true}});
   const role=requestRole(payout.idempotencyKey);if(!role||payout.user.role!==role)throw new Error("CHANGED");
   if(action==="reject-request"){
    // Reject only a request that has never been submitted, including old approval-only requests.
    if(!["PENDING","APPROVED"].includes(payout.status)||payout.providerPayoutId)throw new Error("CHANGED");
    await tx.payout.update({where:{id},data:{status:"CANCELLED"}});
    await tx.earning.updateMany({where:{payoutId:id},data:{payoutId:null}});
    await tx.adminActivityLog.create({data:{adminId:admin.id,entityType:"PAYOUT",entityId:id,action:"PAYOUT_REQUEST_DECLINED",newValue:{status:"CANCELLED"}}});
    await tx.notification.create({data:{userId:payout.userId,kind:"PAYOUT",entityId:id,title:"Payout request declined",body:"No transfer was initiated. Eligible earnings remain available.",emailPending:false}});
    return;
   }
   if(!cfg?.enabled)throw new Error("PAYOUT_DISABLED");
   if(payout.status!=="PENDING"||!payout.destination||!payout.weekCutoff||!payout.destination.active||payout.destination.userId!==payout.userId||payout.destination.providerScope!==cfg.scope||payout.providerScope!==cfg.scope||payout.user.status!=="ACTIVE")throw new Error("CHANGED");
   const profile=role==="MOTHER"?await tx.motherProfile.findUnique({where:{userId:payout.userId},select:{verificationStatus:true}}):await tx.deliveryAgentProfile.findUnique({where:{userId:payout.userId},select:{verificationStatus:true}});
   if(profile?.verificationStatus!=="APPROVED")throw new Error("CHANGED");
   const rows=await tx.earning.findMany({where:weeklyEarningsWhere(payout.userId,role,payout.weekCutoff,id),select:{id:true,grossAmount:true,commissionAmount:true,netAmount:true}});
   const all=await tx.earning.count({where:{payoutId:id}});
   const sum=summarizeEarnings(rows);
   if(!all||all!==rows.length||sum.net!==toPaise(payout.amount)||!payout.grossAmount||payout.commissionAmount===null||sum.gross!==toPaise(payout.grossAmount)||sum.commission!==toPaise(payout.commissionAmount))throw new Error("CHANGED");
   payoutPayload(cfg,{id,paise:sum.net,fundAccountId:payout.destination.providerFundAccountId,kind:payout.destination.kind});
   // Commit a single submission intent before contacting the provider. No other approval can send it.
   const changed=await tx.payout.updateMany({where:{id,status:"PENDING"},data:{status:"PROCESSING",providerStatus:"submission_requested",lastCheckedAt:new Date()}});
   if(!changed.count)throw new Error("CHANGED");
   await tx.adminActivityLog.create({data:{adminId:admin.id,entityType:"PAYOUT",entityId:id,action:"PAYOUT_APPROVED_FOR_RAZORPAYX",newValue:{amountPaise:sum.net,earningIds:rows.map(r=>r.id),status:"PROCESSING"}}});
   await tx.notification.create({data:{userId:payout.userId,kind:"PAYOUT",entityId:id,title:"Weekly payout approved",body:"Your payout has been approved for provider processing. Bank credit is not yet confirmed.",emailPending:false}});
  });
  if(action==="approve-request"){
   const status=await sendApprovedPayout(id);
   scheduleEntityPush([id]);
   return NextResponse.json({message:"Payout status: "+status+". For processing or uncertain transfers, reconcile the provider reference; do not submit again."});
  }
  if(action==="reject-request")scheduleEntityPush([id]);
  return NextResponse.json({message:"Review saved. No new transfer was initiated."});
 }catch(e){
  const code=e instanceof Error?e.message:"";
  if(code==="PAYOUT_DISABLED")return NextResponse.json({error:"Live RazorpayX transfers are disabled. Configure and verify the payout account first."},{status:503});
  if(["CHANGED","INVALID_AMOUNT","PROVIDER_REVIEW","INVALID_REFERENCE"].includes(code))return NextResponse.json({error:"The record, provider response or available balance needs review. No new transfer was submitted by this review."},{status:409});
  return serviceUnavailable();
 }
}
