import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/app/generated/prisma/client";
import { positivePayTestMode } from "@/lib/positive-pay-mode";
import { advanceReservation, withdrawalCheck, type ReservationStatus } from "@/lib/positive-pay-rules";
type Role = "MOTHER"|"DELIVERY_AGENT";
type Kind = "BANK"|"UPI";
const provider="positive-pay-test-simulation";
const destination=(kind:Kind)=>kind==="BANK"?"Test bank •••• 1234":"Test UPI ••••@example";
function requireTest(){if(!positivePayTestMode())throw Error("TEST_DISABLED");}
export async function lockPartner(tx:Prisma.TransactionClient,userId:string){
  await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${"positive-pay-test-partner:"+userId},0))`;
}
const integer=(v:Prisma.Decimal|null|undefined)=>v?Number(v.mul(100).toFixed(0)):0;
export async function partnerWithdrawalOverview(tx:Prisma.TransactionClient,userId:string,role:Role){
  const [policy,available,pending,payouts,legacy]=await Promise.all([
    tx.positivePayPolicy.findUnique({where:{id:"test"}}),
    tx.earning.aggregate({where:{userId,beneficiaryRole:role,currency:"INR",status:"AVAILABLE"},_sum:{netAmount:true}}),
    tx.earning.aggregate({where:{userId,beneficiaryRole:role,currency:"INR",status:"PENDING"},_sum:{netAmount:true}}),
    tx.payout.findMany({where:{userId,provider,currency:"INR"},orderBy:{requestedAt:"desc"}}),
    tx.payout.count({where:{userId,OR:[{provider:null},{provider:{not:provider}}]}})
  ]);
  const minimumPaise=(role==="MOTHER"?policy?.motherMinimumPaise:policy?.riderMinimumPaise)??null;
  const reserved=payouts.filter(p=>["PENDING","APPROVED","PROCESSING","PAID"].includes(p.status)).reduce((n,p)=>n+integer(p.amount),0);
  const availablePaise=Math.max(0,integer(available._sum.netAmount)-reserved);
  return {currency:"INR",simulated:true,availablePaise,pendingPaise:integer(pending._sum.netAmount),minimumPaise,shortfallPaise:minimumPaise===null?null:Math.max(0,minimumPaise-availablePaise),feePaise:0,
    enabled:legacy===0&&minimumPaise!==null,legacyReviewRequired:legacy>0,
    history:payouts.slice(0,30).map(p=>({id:p.id,amountPaise:integer(p.amount),status:p.failureReason==="SIMULATED_REVERSED"?"REVERSED":p.status,destination:destination(p.idempotencyKey?.endsWith(":BANK")?"BANK":"UPI"),at:p.requestedAt.toISOString()}))};
}
export async function getPartnerWithdrawal(userId:string,role:Role){
  if(!positivePayTestMode())return {enabled:false,simulated:false};
  return prisma.$transaction(async tx=>partnerWithdrawalOverview(tx,userId,role),{isolationLevel:"RepeatableRead"});
}
// This simulator NEVER invokes a real payout provider. Test-only destinations
// are fixed, not real bank/UPI credentials. Existing non-simulator payout
// records cause a fail-closed review, rather than inferring remaining earnings.
export async function reserveTestWithdrawal(userId:string,role:Role,requestId:string,amountPaise:number,kind:Kind){
  requireTest();
  return prisma.$transaction(async tx=>{
    await lockPartner(tx,userId);
    const prefix="positive-pay:test:payout:"+userId+":"+requestId+":";
    const existing=await tx.payout.findFirst({where:{userId,provider,idempotencyKey:{startsWith:prefix}}});
    if(existing){
      if(integer(existing.amount)!==amountPaise||existing.idempotencyKey!==prefix+kind)throw Error("REQUEST_CONFLICT");
      return {id:existing.id,...await partnerWithdrawalOverview(tx,userId,role)};
    }
    const view=await partnerWithdrawalOverview(tx,userId,role);
    if(view.legacyReviewRequired)throw Error("LEGACY_PAYOUT_REVIEW_REQUIRED");
    withdrawalCheck({amountPaise,availablePaise:view.availablePaise,minimumPaise:view.minimumPaise,feePaise:0});
    const row=await tx.payout.create({data:{userId,amount:amountPaise/100,currency:"INR",status:"PROCESSING",provider,idempotencyKey:prefix+kind}});
    return {id:row.id,...await partnerWithdrawalOverview(tx,userId,role)};
  });
}
// Admin-only test event, to exercise deterministic release/reversal. It cannot
// mark a real provider payout paid and must never be made a webhook handler.
export async function resolveTestWithdrawal(id:string,result:ReservationStatus){
  requireTest();
  return prisma.$transaction(async tx=>{
    const candidate=await tx.payout.findFirst({where:{id,provider}});
    if(!candidate)throw Error("UNKNOWN_PAYOUT");
    await lockPartner(tx,candidate.userId);
    const row=await tx.payout.findUniqueOrThrow({where:{id}});
    if(!["PROCESSING","PAID","FAILED"].includes(row.status))throw Error("UNKNOWN_PAYOUT");
    const current=(row.failureReason==="SIMULATED_REVERSED"?"REVERSED":row.status) as ReservationStatus;
    const next=advanceReservation(current,result);
    if(next!==current)await tx.payout.update({where:{id},data:{status:next==="REVERSED"?"FAILED":next,processedAt:new Date(),failureReason:next==="REVERSED"?"SIMULATED_REVERSED":next==="FAILED"?"SIMULATED_FAILED":null}});
    return {id,status:next};
  });
}
