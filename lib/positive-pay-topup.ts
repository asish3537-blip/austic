import { prisma } from "@/lib/prisma";
import { lockWallet } from "@/lib/marketplace-rules";
import { pilotGateway, pilotRazorpayConfig } from "@/lib/pilot-payments";
import { positivePayTestMode } from "@/lib/positive-pay-mode";
import { paise } from "@/lib/positive-pay-rules";
import { requestPilotRefund } from "@/lib/pilot-refund";

const creditRef=(id:string)=>"positive-pay:test:topup:"+id;
const reserveRef=(id:string)=>"positive-pay:test:refund:"+id;
const releaseRef=(id:string)=>"positive-pay:test:refund-release:"+id;
export function requirePositivePayGateway() {
  const config=pilotRazorpayConfig();
  if(!positivePayTestMode()||!config)throw Error("POSITIVE_PAY_TEST_UNAVAILABLE");
  return config;
}
export async function createTopUp(userId:string,requestId:string,amountPaise:number) {
  const config=requirePositivePayGateway();
  if(paise(amountPaise)<100||amountPaise>50000)throw Error("INVALID_AMOUNT");
  const intent=await prisma.positivePayTopUp.upsert({
    where:{userId_requestId:{userId,requestId}},update:{},create:{userId,requestId,amountPaise}
  });
  if(intent.amountPaise!==amountPaise)throw Error("REQUEST_CONFLICT");
  return prisma.$transaction(async tx=>{
    await lockWallet(tx,userId);
    const current=await tx.positivePayTopUp.findUniqueOrThrow({where:{id:intent.id}});
    if(current.capturedAt)return {id:current.id,paid:true};
    let providerOrderId=current.providerOrderId;
    if(!providerOrderId) {
      // A lost create-order response cannot be presented to checkout: the remote
      // order ID must first be persisted. No captured funds are assumed.
      const remote=await pilotGateway("orders",{amount:amountPaise,currency:"INR",receipt:current.id,partial_payment:false,notes:{purpose:"positive_pay_test_only"}});
      if(!/^order_[A-Za-z0-9]+$/.test(remote.id)||remote.amount!==amountPaise||remote.currency!=="INR")throw Error("PROVIDER_MISMATCH");
      providerOrderId=remote.id as string;
      await tx.positivePayTopUp.update({where:{id:current.id},data:{providerOrderId}});
    }
    return {id:current.id,paid:false,key:config.id,mode:"test",amount:amountPaise,currency:"INR",providerOrderId};
  },{timeout:20000});
}
export async function captureTopUp(providerOrderId:string,paymentId:string) {
  requirePositivePayGateway();
  const row=await prisma.positivePayTopUp.findUnique({where:{providerOrderId}});
  if(!row)throw Error("UNKNOWN_TOPUP");
  const remote=await pilotGateway("payments/"+encodeURIComponent(paymentId));
  if(remote.id!==paymentId||remote.order_id!==providerOrderId||remote.amount!==row.amountPaise||remote.currency!=="INR")throw Error("PROVIDER_MISMATCH");
  return prisma.$transaction(async tx=>{
    await lockWallet(tx,row.userId);
    const current=await tx.positivePayTopUp.findUniqueOrThrow({where:{id:row.id}});
    if(current.capturedAt){
      if(current.providerPaymentId!==paymentId)throw Error("PROVIDER_MISMATCH");
      return {paid:true};
    }
    if(remote.status!=="captured"||remote.captured!==true)return {paid:false};
    await tx.walletLedgerEntry.create({data:{userId:row.userId,direction:"CREDIT",amount:row.amountPaise/100,currency:"INR",reference:creditRef(row.id),description:"Positive Pay · Razorpay Test top-up",metadata:{testCredit:true,withdrawable:false,source:"POSITIVE_PAY_TEST",amountPaise:row.amountPaise}}});
    await tx.positivePayTopUp.update({where:{id:row.id},data:{providerPaymentId:paymentId,capturedAt:new Date()}});
    return {paid:true};
  });
}
export async function positivePayOverview(userId:string) {
  if(!positivePayTestMode())return {enabled:false,availablePaise:0,points:0,topups:[]};
  const [entries,topups,awards]=await prisma.$transaction(async tx=>Promise.all([
    tx.walletLedgerEntry.findMany({where:{userId,currency:"INR",reference:{startsWith:"positive-pay:test:"}},select:{direction:true,amount:true}}),
    tx.positivePayTopUp.findMany({where:{userId},orderBy:{createdAt:"desc"},take:30}),
    tx.positivePayPointAward.aggregate({where:{userId},_sum:{points:true}})
  ]),{isolationLevel:"RepeatableRead"});
  const availablePaise=entries.reduce((sum,entry)=>sum+(entry.direction==="CREDIT"?1:-1)*Number(entry.amount.mul(100).toFixed(0)),0);
  return {enabled:true,gatewayReady:Boolean(pilotRazorpayConfig()),availablePaise,points:awards._sum.points??0,topups:topups.map(t=>({id:t.id,amountPaise:t.amountPaise,paid:Boolean(t.capturedAt),refundStatus:t.refundStatus,createdAt:t.createdAt.toISOString()}))};
}
export async function reconcileTopUp(userId:string,id:string) {
  requirePositivePayGateway();
  const row=await prisma.positivePayTopUp.findFirst({where:{id,userId}});
  if(!row)throw Error("UNKNOWN_TOPUP");
  if(row.capturedAt)return {paid:true};
  if(!row.providerOrderId)return {paid:false};
  const result=await pilotGateway("orders/"+encodeURIComponent(row.providerOrderId)+"/payments");
  const captured=(Array.isArray(result.items)?result.items:[]).find((p:{status:string})=>p.status==="captured");
  return captured?captureTopUp(row.providerOrderId,captured.id):{paid:false};
}
// Only unused, isolated test credits are eligible. Legacy checkout explicitly excludes
// this namespace, so no test cash can be spent in the current production checkout.
// Keep the reservation durable on ambiguous provider failures. Do not release
// until a terminal FAILED refund has been independently verified.
export async function refundUnusedTopUp(userId:string,id:string) {
  requirePositivePayGateway();
  const row=await prisma.$transaction(async tx=>{
    await lockWallet(tx,userId);
    const t=await tx.positivePayTopUp.findFirst({where:{id,userId}});
    if(!t?.capturedAt||!t.providerOrderId||!t.providerPaymentId)throw Error("UNKNOWN_TOPUP");
    if(t.refundStatus==="FAILED"||t.refundStatus==="REFUNDED")return t;
    if(!t.refundStatus){
      const original=await tx.walletLedgerEntry.findUnique({where:{reference:creditRef(id)}});
      if(!original||original.userId!==userId||!original.amount.eq(t.amountPaise/100))throw Error("TOPUP_LEDGER_MISMATCH");
      await tx.walletLedgerEntry.create({data:{userId,direction:"DEBIT",amount:t.amountPaise/100,currency:"INR",reference:reserveRef(id),description:"Positive Pay · Test refund reserved",metadata:{testCredit:true,amountPaise:t.amountPaise}}});
      return tx.positivePayTopUp.update({where:{id},data:{refundStatus:"PENDING"}});
    }
    return t;
  });
  if(row.refundStatus==="REFUNDED"||row.refundStatus==="FAILED")return {refundStatus:row.refundStatus};
  if(!row.providerOrderId||!row.providerPaymentId)throw Error("UNKNOWN_TOPUP");
  const paymentPath="payments/"+encodeURIComponent(row.providerPaymentId);
  // Use existing Razorpay Test refund adapter; stable receipt and idempotency.
  // If a failed provider refund exists, independently verify its exact allocation
  // and release once. Any ambiguous state remains reserved for reconciliation.
  const list=await pilotGateway(paymentPath+"/refunds?count=100");
  const failed=(Array.isArray(list.items)?list.items:[]).find((r:{receipt?:string;status:string})=>r.receipt===id&&r.status==="failed");
  let status:"FAILED"|"REFUNDED"|"PENDING",providerRefundId:string;
  if(failed){
    if(!/^rfnd_[A-Za-z0-9]+$/.test(failed.id)||failed.payment_id!==row.providerPaymentId||failed.amount!==row.amountPaise||failed.currency!=="INR")throw Error("PROVIDER_MISMATCH");
    status="FAILED";providerRefundId=failed.id;
  }else{
    const result=await requestPilotRefund({id,providerOrderId:row.providerOrderId,providerPaymentId:row.providerPaymentId,amountPaise:row.amountPaise},pilotGateway);
    status=result.refunded?"REFUNDED":"PENDING";providerRefundId=result.refundId;
  }
  return prisma.$transaction(async tx=>{
    await lockWallet(tx,userId);
    const current=await tx.positivePayTopUp.findUniqueOrThrow({where:{id}});
    if(current.refundStatus==="REFUNDED"||current.refundStatus==="FAILED")return {refundStatus:current.refundStatus};
    if(status==="FAILED")await tx.walletLedgerEntry.create({data:{userId,direction:"CREDIT",amount:row.amountPaise/100,currency:"INR",reference:releaseRef(id),description:"Positive Pay · Failed Test refund released",metadata:{testCredit:true,amountPaise:row.amountPaise}}});
    await tx.positivePayTopUp.update({where:{id},data:{refundStatus:status,providerRefundId}});
    return {refundStatus:status};
  });
}
