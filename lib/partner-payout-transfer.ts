import { prisma } from "@/lib/prisma";
import { lockWallet } from "@/lib/marketplace-rules";
import { payoutConfig,fetchProviderPayout,submitProviderPayout,verifyProviderPayout } from "@/lib/razorpayx";
import { payoutState,toPaise } from "@/lib/weekly-payout-policy";
import { payoutRequestProvider } from "@/lib/payout-request";
export async function reconcilePartnerPayout(id:string,providerId?:string,provided?:unknown){
 const cfg=payoutConfig();if(!cfg)throw new Error("PAYOUT_DISABLED");
 const row=await prisma.payout.findUnique({where:{id},include:{destination:true}});
 if(!row||row.provider!==payoutRequestProvider||!row.destination||row.providerScope!==cfg.scope||!["PROCESSING","PAID"].includes(row.status))throw new Error("CHANGED");
 const remote=provided??await fetchProviderPayout(cfg,providerId??row.providerPayoutId??"");
 const receipt=verifyProviderPayout(remote,{id:row.id,paise:toPaise(row.amount),fundAccountId:row.destination.providerFundAccountId,providerPayoutId:row.providerPayoutId});
 const desired=payoutState(receipt.status);
 return prisma.$transaction(async tx=>{
  await lockWallet(tx,row.userId);
  const current=await tx.payout.findUniqueOrThrow({where:{id}});
  if(!["PROCESSING","PAID"].includes(current.status))return current.status;
  if(current.providerPayoutId&&current.providerPayoutId!==receipt.id)throw new Error("PROVIDER_REVIEW");
  // A stale processing response cannot downgrade a previously confirmed payment.
  if(current.status==="PAID"&&desired!=="FAILED"&&desired!=="PAID")return current.status;
  // A successful payout may only be reversed when the provider actually says reversed.
  if(current.status==="PAID"&&desired==="FAILED"&&receipt.status!=="reversed")throw new Error("PROVIDER_REVIEW");
  const changed=current.status!==desired;
  await tx.payout.update({where:{id},data:{providerPayoutId:receipt.id,providerStatus:receipt.status,providerUtr:receipt.utr??current.providerUtr,status:desired,lastCheckedAt:new Date(),
   ...(desired==="PAID"?{processedAt:current.processedAt??new Date(),failureReason:null}:desired==="FAILED"?{processedAt:new Date(),failureReason:"RazorpayX reported "+receipt.status}:{failureReason:null})}});
  if(desired==="PAID"&&changed){
   // Never create earnings here. Mark only the reserved, previously available rows.
   const paid=await tx.earning.updateMany({where:{payoutId:id,status:"AVAILABLE"},data:{status:"PAID",paidAt:new Date()}});
   const allocations=await tx.earning.count({where:{payoutId:id}});
   if(paid.count!==allocations||!allocations){
    await tx.payout.update({where:{id},data:{failureReason:"Provider confirmed transfer; ledger reconciliation required."}});
    const admins=await tx.user.findMany({where:{role:"ADMIN",status:"ACTIVE"},select:{id:true}});
    await tx.notification.createMany({data:admins.map(a=>({userId:a.id,kind:"PAYOUT",entityId:id,title:"Payout ledger needs reconciliation",body:"Provider confirmed a payout but its earning allocation needs review.",emailPending:false}))});
   }
  }else if(desired==="FAILED"&&changed){
   // A confirmed failure/reversal releases the reservation. Cancelled/reversed earning rows are never resurrected.
   await tx.earning.updateMany({where:{payoutId:id,status:"PAID"},data:{status:"AVAILABLE",paidAt:null}});
   await tx.earning.updateMany({where:{payoutId:id},data:{payoutId:null}});
  }
  if(changed)await tx.notification.create({data:{userId:row.userId,kind:"PAYOUT",entityId:id,emailPending:false,title:desired==="PAID"?"Weekly payout processed":desired==="FAILED"?"Payout failed or reversed":"Payout processing",body:desired==="PAID"?"RazorpayX confirmed processing of your payout. Check the bank or UPI account for receipt.":desired==="FAILED"?"RazorpayX reported a failed or reversed transfer. Eligible earnings are available for a new request.":"Your payout is being tracked."}});
  return desired;
 });
}
/** Only called after a committed admin approval reserves the exact allocation. Never retry an ambiguous submission. */
export async function sendApprovedPayout(id:string){
 const cfg=payoutConfig();if(!cfg?.enabled)throw new Error("PAYOUT_DISABLED");
 const row=await prisma.payout.findUnique({where:{id},include:{destination:true}});
 if(!row||row.status!=="PROCESSING"||row.providerPayoutId||row.providerScope!==cfg.scope||!row.destination||row.destination.providerScope!==cfg.scope)throw new Error("CHANGED");
 try{
  const remote=await submitProviderPayout(cfg,{id,paise:toPaise(row.amount),fundAccountId:row.destination.providerFundAccountId,kind:row.destination.kind});
  return await reconcilePartnerPayout(id,undefined,remote);
 }catch{
  // A request timeout may mean money has already been sent. Keep allocations locked;
  // require an admin to attach the provider payout ID and reconcile, not submit again.
  await prisma.payout.updateMany({where:{id,status:"PROCESSING",providerPayoutId:null},data:{failureReason:"Provider submission could not be confirmed. Locate the reference in RazorpayX before taking any action.",lastCheckedAt:new Date()}});
  return "PROCESSING" as const;
 }
}
/** GET-only provider reconciliation; no cron or status refresh can send a new transfer. */
export async function reconcilePendingPartnerPayouts(){
 if(!payoutConfig())return [];
 const rows=await prisma.payout.findMany({where:{provider:payoutRequestProvider,providerPayoutId:{not:null},OR:[{status:"PROCESSING"},{status:"PAID",processedAt:{gte:new Date(Date.now()-14*86400000)}}]},orderBy:{lastCheckedAt:{sort:"asc",nulls:"first"}},take:10,select:{id:true}});
 return Promise.allSettled(rows.map(row=>reconcilePartnerPayout(row.id)));
}
