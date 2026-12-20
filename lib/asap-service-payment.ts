import type {AsapShipment, Prisma} from "@/app/generated/prisma/client";
import {prisma} from "./prisma";
import {razorpayConfig,razorpayRequest} from "./razorpay";
import {verifiedAsapContribution} from "./asap-pricing";
import {ASAP_OFFER_MS} from "./asap-rules";
import {notifyOffer} from "./asap-notify";
import {scheduleEntityPush} from "./web-push";
import {lockWallet} from "./marketplace-rules";

export function liveAsapPaymentConfig(){
  const config=razorpayConfig();
  return config?.id.startsWith("rzp_live_")?config:null;
}

export async function lockAsapFee(tx:Prisma.TransactionClient,id:string){
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"asap:"+id},0))`;
}

/** Cancellation credits a verified, paid service fee exactly once. */
export async function refundAsapServiceFee(tx:Prisma.TransactionClient,row:AsapShipment){
  if(!row.serviceFeeCapturedAt||row.serviceFeeRefundedAt||row.serviceFeePaise<=0)return;
  await lockWallet(tx,row.senderId);
  await tx.walletLedgerEntry.create({data:{
    userId:row.senderId,reference:"asap-fee-refund:"+row.id,direction:"CREDIT",
    amount:row.serviceFeePaise/100,currency:"INR",description:"ASAP service fee cancellation credit",
    metadata:{shipmentId:row.id,providerPaymentId:row.serviceFeePaymentId}
  }});
  await tx.asapShipment.update({where:{id:row.id},data:{serviceFeeRefundedAt:new Date()}});
}

export async function releasePaidAsapOffer(tx:Prisma.TransactionClient,row:AsapShipment){
  const offered=await tx.asapShipment.update({where:{id:row.id},data:{
    status:"OFFERED",offerEndsAt:new Date(Date.now()+ASAP_OFFER_MS),version:{increment:1}
  }});
  await notifyOffer(tx,offered);
}

export async function recordAsapFeeReceipt(providerOrderId:string,paymentId:string){
  const local=await prisma.asapShipment.findUnique({where:{serviceFeeOrderId:providerOrderId}});
  if(!local)return null;
  if(!liveAsapPaymentConfig())throw Error("Live ASAP fee verification is unavailable.");
  const remote=await razorpayRequest("payments/"+encodeURIComponent(paymentId));
  if(remote.id!==paymentId||remote.order_id!==providerOrderId||remote.amount!==local.serviceFeePaise||remote.currency!=="INR")throw Error("ASAP payment details do not match.");
  if(remote.status!=="captured"||remote.captured!==true||remote.amount_refunded!==0)return {paid:false};
  if(!Number.isSafeInteger(remote.fee)||remote.fee<0)return {paid:false};
  const result=await prisma.$transaction(async tx=>{
    await lockAsapFee(tx,local.id);
    const row=await tx.asapShipment.findUniqueOrThrow({where:{id:local.id}});
    if(row.serviceFeeCapturedAt){
      if(row.serviceFeePaymentId!==paymentId)throw Error("ASAP payment already recorded.");
      return {paid:true,refunded:Boolean(row.serviceFeeRefundedAt),notify:false};
    }
    const captured=await tx.asapShipment.update({where:{id:row.id},data:{
      serviceFeePaymentId:paymentId,serviceFeeCapturedAt:new Date(),serviceFeeProcessorPaise:remote.fee
    }});
    if(row.status==="CANCELLED"||!verifiedAsapContribution(row.serviceFeePaise,remote.fee)){
      await tx.asapShipment.update({where:{id:row.id},data:{status:"CANCELLED"}});
      await refundAsapServiceFee(tx,captured);
      return {paid:true,refunded:true,notify:false};
    }
    if(row.status!=="FEE_PENDING")throw Error("Unexpected ASAP payment state.");
    await releasePaidAsapOffer(tx,captured);
    return {paid:true,refunded:false,notify:true};
  });
  if(result.notify)scheduleEntityPush([local.id]);
  return {paid:result.paid,refunded:result.refunded};
}
