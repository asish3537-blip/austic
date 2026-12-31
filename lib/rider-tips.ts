import {verifyHeldTip} from "./rider-tip-capture";
import {prisma} from "@/lib/prisma";
import {razorpayConfig,razorpayRequest} from "@/lib/razorpay";
import {lockWallet} from "@/lib/marketplace-rules";
import type {Prisma} from "@/app/generated/prisma/client";
import {MAX_RIDER_TIP_PAISE} from "@/lib/rider-tip-policy";
export const tipReasons=["ROAD_CONDITION","EXTRA_DISTANCE","CORRECTED_LOCATION","OTHER"] as const;
export function tipConfig(env=process.env){
 // Collection is deliberately sandbox-only until refund, settlement and live provider approval gates are complete.
 const cfg=razorpayConfig(),limit=Number(env.RIDER_TIP_MAX_PAISE);
 if(env.RIDER_TIPS_TEST_ENABLED!=="true"||env.VERCEL_ENV||env.NODE_ENV==="production"||env.PAUSTIK_LOCAL_POSTGRES!=="true"||!cfg?.id.startsWith("rzp_test_")||!Number.isInteger(limit)||limit<100||limit>MAX_RIDER_TIP_PAISE)return null;
 try{const db=new URL(env.DATABASE_URL??"");if(!["localhost","127.0.0.1","[::1]"].includes(db.hostname)||!db.pathname.endsWith("_test"))return null;}catch{return null;}
 return {key:cfg.id,limit,mode:"test"};
}
export async function tipParticipants(tx:Prisma.TransactionClient,kind:"MEAL"|"ASAP",id:string){
 if(kind==="MEAL"){
  const d=await tx.delivery.findUnique({where:{id},include:{agent:true,order:{include:{mother:true}}}});
  if(!d?.agent||d.status!=="DELIVERED"||!d.deliveredAt||d.order.status!=="DELIVERED"||d.order.paymentStatus!=="CAPTURED")throw new Error("NOT_ELIGIBLE");
  return {riderId:d.agent.userId,payers:[d.order.customerId,d.order.mother.userId]};
 }
 const d=await tx.asapShipment.findUnique({where:{id},include:{courier:true}});
 if(!d?.courier||d.status!=="DELIVERED"||!d.cashReceivedAt||d.serviceFeeRefundedAt||(d.serviceFeePaise>0&&!d.serviceFeeCapturedAt))throw new Error("NOT_ELIGIBLE");
 return {riderId:d.courier.userId,payers:[d.senderId]};
}
export async function recordTipCapture(orderId:string,paymentId:string){
 if(!tipConfig())throw new Error("DISABLED");
 if(!/^order_[A-Za-z0-9]+$/.test(orderId)||!/^pay_[A-Za-z0-9]+$/.test(paymentId))throw new Error("INVALID_REFERENCE");
 const row=await prisma.riderTipPayment.findUnique({where:{providerOrderId:orderId}});
 if(!row||row.providerMode!=="test")throw new Error("UNKNOWN");
 const remote=await razorpayRequest("payments/"+paymentId);
 if(remote.id!==paymentId||remote.order_id!==orderId||remote.amount!==row.amountPaise||remote.currency!=="INR"||!["captured","refunded"].includes(remote.status)||remote.captured!==true)throw new Error("UNVERIFIED");
 return prisma.$transaction(async tx=>{
  await lockWallet(tx,row.payerId);
  const current=await tx.riderTipPayment.findUniqueOrThrow({where:{id:row.id}});
  if(current.providerPaymentId===paymentId&&["CAPTURED_HELD","WALLET_CREDITED","CREDIT_REQUESTED","REFUND_REVIEW","REFUND_PENDING","REFUNDED","REFUND_FAILED","SETTLED_TEST","WITHDRAWAL_RESERVED_TEST","WITHDRAWN_TEST"].includes(current.status))return {paid:true};
  if(current.status!=="PENDING"||current.providerPaymentId||remote.status!=="captured")throw new Error("CHANGED");
  if(current.payerId!==row.payerId||(current.deliveryKind!=="MEAL"&&current.deliveryKind!=="ASAP"))throw Error("CHANGED");
  const participants=await tipParticipants(tx,current.deliveryKind,current.deliveryId);
  verifyHeldTip(current,participants,{orderId,amount:remote.amount,refunded:remote.amount_refunded});
  // Capture is real in sandbox, but cannot be withdrawn or represented as settled bank funds.
  await tx.riderTipPayment.update({where:{id:row.id},data:{providerPaymentId:paymentId,capturedAt:new Date(),status:"CAPTURED_HELD"}});
  return {paid:true};
 });
}
