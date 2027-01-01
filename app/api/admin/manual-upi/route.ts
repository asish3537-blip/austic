import {NextResponse} from "next/server";
import {z} from "zod";
import {getCurrentUser} from "@/lib/auth";
import {rejectCrossOrigin} from "@/lib/http";
import {readBoundedBody} from "@/lib/request-body";
import {prisma} from "@/lib/prisma";
import {lockWallet} from "@/lib/marketplace-rules";
import {manualConfig,manualScope,decryptUpi,amountQr,canonicalUtr} from "@/lib/manual-upi";
import {requestRole,payoutRequestProvider} from "@/lib/payout-request";
import {weeklyEarningsWhere} from "@/lib/partner-payout-eligibility";
import {summarizeEarnings,toPaise} from "@/lib/weekly-payout-policy";
const reference=z.string().trim().min(12).max(35);
const schema=z.discriminatedUnion("action",[
 z.object({id:z.string().uuid(),action:z.literal("inspect"),confirmed:z.literal(true)}).strict(),
 z.object({id:z.string().uuid(),action:z.literal("claim"),confirmed:z.literal(true),beneficiaryName:z.string().trim().min(3).max(80),settlementReference:reference,amountPaise:z.number().int().positive(),verifiedFundsPaise:z.number().int().positive()}).strict(),
 z.object({id:z.string().uuid(),action:z.literal("paid"),confirmed:z.literal(true),reference,amountPaise:z.number().int().positive()}).strict(),
 z.object({id:z.string().uuid(),action:z.literal("reverse"),confirmed:z.literal(true),reference,amountPaise:z.number().int().positive()}).strict(),
 z.object({id:z.string().uuid(),action:z.literal("no-debit"),confirmed:z.literal(true),reference,amountPaise:z.number().int().positive()}).strict(),
 z.object({id:z.string().uuid(),action:z.literal("reject"),confirmed:z.literal(true)}).strict(),
]);
const reply=(data:object,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(request:Request){
 const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
 const admin=await getCurrentUser();
 if(!admin||admin.role!=="ADMIN"||admin.status!=="ACTIVE")return reply({error:"Active admin required."},403);
 const cfg=manualConfig();if(!cfg)return reply({error:"Manual UPI is not enabled."},503);
 const parsed=schema.safeParse(await readBoundedBody(request,2048).then(JSON.parse).catch(()=>null));
 if(!parsed.success)return reply({error:"Invalid review or missing confirmation."},400);
 const data=parsed.data;
 try{
 const result=await prisma.$transaction(async tx=>{
  const existing=await tx.payout.findUnique({where:{id:data.id}});
  if(!existing||existing.provider!==payoutRequestProvider||existing.providerScope!==manualScope)throw new Error("REVIEW");
  await lockWallet(tx,existing.userId);
  const payout=await tx.payout.findUniqueOrThrow({where:{id:data.id},include:{destination:true,user:true}});
  const role=requestRole(payout.idempotencyKey),amount=toPaise(payout.amount);
  const dest=payout.destination;
  if(!role||!dest||dest.userId!==payout.userId||dest.providerScope!==manualScope||payout.providerPayoutId)throw new Error("REVIEW");
  const secret=await tx.manualUpiDestination.findUnique({where:{destinationId:dest.id}});
  if(!secret||secret.userId!==payout.userId)throw new Error("REVIEW");
  const claim=await tx.manualUpiReview.findUnique({where:{payoutId:payout.id}});
  const audit=async(action:string,value:import("@/app/generated/prisma/client").Prisma.InputJsonObject)=>tx.adminActivityLog.create({data:{adminId:admin.id,entityType:"PAYOUT",entityId:payout.id,action,newValue:value}});
  const notify=async(title:string,body:string)=>tx.notification.create({data:{userId:payout.userId,entityId:payout.id,kind:"PAYOUT",title,body,emailPending:false}});
  if(data.action==="reject"){
   if(payout.status!=="PENDING"||claim)throw new Error("REVIEW");
   await tx.earning.updateMany({where:{payoutId:payout.id,status:"AVAILABLE"},data:{payoutId:null}});
   await tx.payout.update({where:{id:payout.id},data:{status:"CANCELLED",providerStatus:"manual_declined"}});
   await audit("MANUAL_UPI_DECLINED",{});await notify("Payout declined","No transfer initiated; eligible earnings remain available.");
   return {message:"Declined without payment."};
  }
  if(data.action==="reverse"||data.action==="no-debit"){
   const kind=data.action==="reverse"?"REVERSAL":"NO_DEBIT",ref=canonicalUtr(data.reference);
   const prior=await tx.manualBankReceipt.findUnique({where:{payoutId_kind:{payoutId:payout.id,kind}}});
   if(prior){if(prior.reference!==ref||prior.amountPaise!==data.amountPaise)throw new Error("REVIEW");return {message:"Bank reconciliation already recorded."};}
   if(!claim||claim.adminId!==admin.id||data.amountPaise!==amount||(data.action==="reverse"?payout.status!=="PAID":payout.status!=="PROCESSING"))throw new Error("REVIEW");
   if(await tx.payout.findFirst({where:{providerUtr:ref}}))throw new Error("REVIEW");
   await tx.manualBankReceipt.create({data:{reference:ref,payoutId:payout.id,adminId:admin.id,kind,amountPaise:amount}});
   // Release only unmodified eligible rows; reversed/refunded earnings must not become available.
   if(data.action==="reverse")await tx.earning.updateMany({where:{payoutId:payout.id,status:"PAID",order:weeklyEarningsWhere(payout.userId,role,payout.weekCutoff??new Date(),payout.id).order},data:{status:"AVAILABLE",paidAt:null}});
   await tx.earning.updateMany({where:weeklyEarningsWhere(payout.userId,role,payout.weekCutoff??new Date(),payout.id),data:{payoutId:null}});
   await tx.payout.update({where:{id:payout.id},data:{status:"FAILED",providerStatus:kind==="REVERSAL"?"manual_reversed":"manual_no_debit",lastCheckedAt:new Date()}});
   await audit("MANUAL_UPI_"+kind,{reference:ref,amountPaise:amount});await notify("Payout reconciliation","Finance recorded "+kind.toLowerCase()+". Only eligible earnings are released.");
   return {message:"Bank reconciliation recorded; no new transfer."};
  }
  if(data.action==="paid"){
   const ref=canonicalUtr(data.reference),prior=await tx.manualBankReceipt.findUnique({where:{payoutId_kind:{payoutId:payout.id,kind:"PAYMENT"}}});
   if(prior){if(prior.reference!==ref||prior.amountPaise!==data.amountPaise||payout.status!=="PAID")throw new Error("REVIEW");return {message:"Existing reconciled receipt "+ref};}
   if(!claim||claim.adminId!==admin.id||payout.status!=="PROCESSING"||data.amountPaise!==amount)throw new Error("REVIEW");
   if(await tx.payout.findFirst({where:{providerUtr:ref}}))throw new Error("REVIEW");
   // Re-check the original immutable allocation. If it changed, leave a reconciliation exception, never retry the payment.
  }
  if(!payout.weekCutoff||!dest.active||payout.user.status!=="ACTIVE"||payout.user.role!==role||amount>cfg.limit)throw new Error("REVIEW");
  const profile=role==="MOTHER"?await tx.motherProfile.findUnique({where:{userId:payout.userId}}):await tx.deliveryAgentProfile.findUnique({where:{userId:payout.userId}});
  if(profile?.verificationStatus!=="APPROVED")throw new Error("REVIEW");
  const where=weeklyEarningsWhere(payout.userId,role,payout.weekCutoff,payout.id);
  const rows=await tx.earning.findMany({where,select:{id:true,grossAmount:true,commissionAmount:true,netAmount:true,order:{select:{orderNumber:true,scheduledFor:true}}}});
  const total=summarizeEarnings(rows);
  if(!rows.length||rows.length!==await tx.earning.count({where:{payoutId:payout.id}})||total.net!==amount||total.gross!==toPaise(payout.grossAmount??0)||total.commission!==toPaise(payout.commissionAmount??0))throw new Error("REVIEW");
  if(data.action==="paid"){
   const ref=canonicalUtr(data.reference);
   await tx.manualBankReceipt.create({data:{reference:ref,payoutId:payout.id,kind:"PAYMENT",adminId:admin.id,amountPaise:amount}});
   const changed=await tx.earning.updateMany({where,data:{status:"PAID",paidAt:new Date()}});
   if(changed.count!==rows.length)throw new Error("REVIEW");
   await tx.payout.update({where:{id:payout.id},data:{status:"PAID",providerStatus:"manually_reconciled",providerUtr:ref,processedAt:new Date(),lastCheckedAt:new Date()}});
   await audit("MANUAL_UPI_PAID",{reference:ref,amountPaise:amount});await notify("Payout receipt","Finance manually reconciled ₹"+(amount/100).toFixed(2)+". UTR "+ref+".");
   return {message:"Manually reconciled receipt "+ref};
  }
  if(payout.status!=="PENDING"&&!(payout.status==="PROCESSING"&&claim?.adminId===admin.id))throw new Error("REVIEW");
  const vpa=decryptUpi(cfg.key,dest.id,payout.userId,secret.encryptedVpa);
  const statement={amountPaise:amount,orders:rows.map(r=>({number:r.order.orderNumber,date:r.order.scheduledFor,net:toPaise(r.netAmount)})),grossPaise:total.gross,commissionPaise:total.commission};
  if(data.action==="claim"){
   if(claim||payout.status!=="PENDING"||data.amountPaise!==amount||data.verifiedFundsPaise<amount)throw new Error("REVIEW");
   await tx.manualUpiReview.create({data:{payoutId:payout.id,adminId:admin.id,beneficiaryName:data.beneficiaryName,settlementReference:canonicalUtr(data.settlementReference)}});
   await tx.payout.update({where:{id:payout.id},data:{status:"PROCESSING",providerStatus:"manual_claimed",lastCheckedAt:new Date()}});
   await audit("MANUAL_UPI_CLAIMED",{amountPaise:amount,earningIds:rows.map(r=>r.id)});
   await notify("Payout approved","Finance approved your manual UPI payout. Payment and receipt verification are still pending.");
   return {message:"Claimed for manual reconciliation only. No transfer submitted.",...statement,claimed:true,vpa,qr:amountQr(vpa,amount)};
  }
  await audit("MANUAL_UPI_INSPECTED",{amountPaise:amount});
  return {message:claim?"Confirm the bank debit before recording a receipt.":"Verify beneficiary and settled bank funds before claiming.",...statement,vpa,claimed:Boolean(claim),...(claim?{qr:amountQr(vpa,amount)}:{})};
 });
 return reply(result);
 }catch{return reply({error:"Review the allocation and bank evidence. No transfer was submitted. Do not retry a potentially paid transfer."},409);}
}
