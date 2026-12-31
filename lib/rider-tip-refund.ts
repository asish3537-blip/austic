import {creditTip} from "./tip-credit";
import {tipParticipants} from "./rider-tips";
import {verifyHeldTip} from "./rider-tip-capture";
import { prisma } from "@/lib/prisma";
import { lockWallet } from "@/lib/marketplace-rules";
import { razorpayRequest } from "@/lib/razorpay";
import { tipConfig } from "@/lib/rider-tips";

// Sandbox only. A refund has no relationship to the original meal or wallet.
// An ambiguous submit is a permanent hold until verified provider evidence exists;
// subsequent calls may reconcile but never create a second refund.
export async function refundHeldTip(id: string, adminId: string, action: "request" | "reconcile") {
  if (!tipConfig()) throw Error("DISABLED");
  const claim = await prisma.$transaction(async tx => {
    const row = await tx.riderTipPayment.findUniqueOrThrow({ where: { id } });
    await lockWallet(tx, row.payerId);
    const current = await tx.riderTipPayment.findUniqueOrThrow({ where: { id } });
    if (current.providerMode !== "test" || !current.providerPaymentId || !current.providerOrderId)
      throw Error("UNVERIFIED");
    if (current.status === "REFUNDED" || current.status === "REFUND_FAILED") return { row: current, submit: false };
    if (current.status === "REFUND_REVIEW" || current.status === "REFUND_PENDING") return { row: current, submit: false };
    if (action !== "request" || current.status !== "CAPTURED_HELD") throw Error("NOT_ELIGIBLE");
    const updated = await tx.riderTipPayment.update({ where: { id }, data: {
      status: "REFUND_REVIEW", refundRequestedAt: new Date(),
    } });
    await tx.adminActivityLog.create({data:{adminId,entityType:"RIDER_TIP",entityId:id,action:"TIP_REFUND_RESERVED",newValue:{amountPaise:current.amountPaise}}});
    return { row: updated, submit: true };
  });
  const row = claim.row;
  if (row.status === "REFUNDED" || row.status === "REFUND_FAILED") return { status: row.status, refundId: row.providerRefundId };
  if (!/^pay_[A-Za-z0-9]+$/.test(row.providerPaymentId!) || !/^order_[A-Za-z0-9]+$/.test(row.providerOrderId!)) throw Error("UNVERIFIED");
  const path = "payments/" + row.providerPaymentId;
  const capture = await razorpayRequest(path);
  if (capture.id !== row.providerPaymentId || capture.order_id !== row.providerOrderId ||
      capture.amount !== row.amountPaise || capture.currency !== "INR" ||
      !["captured", "refunded"].includes(capture.status)) throw Error("UNVERIFIED");
  const receipt = "tip_" + id.replaceAll("-", "");
  let remote;
  if (row.providerRefundId) {
    if (!/^rfnd_[A-Za-z0-9]+$/.test(row.providerRefundId)) throw Error("UNVERIFIED");
    remote = await razorpayRequest(path + "/refunds/" + row.providerRefundId);
  } else {
    const history = await razorpayRequest(path + "/refunds?count=100");
    if (!Array.isArray(history.items)) throw Error("UNVERIFIED");
    const matching = history.items.filter((r: {receipt?:string}) => r.receipt === receipt);
    if (matching.length > 1) throw Error("MULTIPLE_REFUNDS");
    remote = matching[0];
    if (!remote && claim.submit) {
      if (capture.status !== "captured" || capture.captured !== true ||
        capture.amount_refunded !== 0 || history.items.length !== 0) throw Error("UNVERIFIED");
      remote = await razorpayRequest(path + "/refund", {amount:row.amountPaise, speed:"normal", receipt}, "paustik-tip-refund-" + id);
    }
  }
  if (!remote) return { status: "REFUND_REVIEW", refundId: null };
  if (!/^rfnd_[A-Za-z0-9]+$/.test(remote.id) || (row.providerRefundId && row.providerRefundId !== remote.id) ||
      remote.payment_id !== row.providerPaymentId || remote.currency !== "INR" || remote.amount !== row.amountPaise ||
      remote.receipt !== receipt || !["pending","processed","failed"].includes(remote.status)) throw Error("UNVERIFIED");
  return prisma.$transaction(async tx => {
    await lockWallet(tx, row.payerId);
    const current = await tx.riderTipPayment.findUniqueOrThrow({where:{id}});
    if (current.providerRefundId && current.providerRefundId !== remote.id) throw Error("UNVERIFIED");
    if (current.status === "REFUNDED" || current.status === "REFUND_FAILED")
      return {status:current.status,refundId:current.providerRefundId};
    if (!["REFUND_REVIEW","REFUND_PENDING"].includes(current.status)) throw Error("CHANGED");
    const status = remote.status === "processed" ? "REFUNDED" : remote.status === "failed" ? "REFUND_FAILED" : "REFUND_PENDING";
    if (current.status !== status || current.providerRefundId !== remote.id) {
      await tx.riderTipPayment.update({where:{id},data:{status,providerRefundId:remote.id,...(status==="REFUNDED"?{refundedAt:new Date()}: {})}});
      await tx.adminActivityLog.create({data:{adminId,entityType:"RIDER_TIP",entityId:id,action:status,newValue:{amountPaise:row.amountPaise,refundId:remote.id}}});
    }
    return {status,refundId:remote.id};
  });
}

export async function decideRiderCredit(id:string,adminId:string,approve:boolean){
 if(!tipConfig())throw Error("DISABLED");
 return prisma.$transaction(async tx=>{
  const row=await tx.riderTipPayment.findUniqueOrThrow({where:{id}});
  await lockWallet(tx,row.payerId);
  const t=await tx.riderTipPayment.findUniqueOrThrow({where:{id}});
  if(t.providerMode!=="test"||!t.providerPaymentId||!t.providerOrderId||t.testWithdrawalId||t.providerRefundId||!t.refundRequestedAt||t.payerId!==row.payerId)throw Error("REVIEW");
  if(t.status==="WALLET_CREDITED"&&approve)return {status:t.status};
  if(t.status!=="CREDIT_REQUESTED"||(t.deliveryKind!=="MEAL"&&t.deliveryKind!=="ASAP"))throw Error("REVIEW");
  if(!approve){
   await tx.adminActivityLog.create({data:{adminId,entityType:"RIDER_TIP",entityId:id,action:"TIP_CREDIT_REJECTED",newValue:{amountPaise:t.amountPaise}}});
   await tx.riderTipPayment.update({where:{id},data:{status:"CAPTURED_HELD",refundRequestedAt:null}});
   return {status:"CAPTURED_HELD"};
  }
  const parties=await tipParticipants(tx,t.deliveryKind,t.deliveryId);
  const path="payments/"+t.providerPaymentId;
  const payment=await razorpayRequest(path),history=await razorpayRequest(path+"/refunds?count=100");
  if(payment.id!==t.providerPaymentId||payment.currency!=="INR"||!payment.captured||payment.status!=="captured"||!Array.isArray(history.items)||history.items.length)throw Error("REVIEW");
  verifyHeldTip(t,parties,{orderId:payment.order_id,amount:payment.amount,refunded:payment.amount_refunded});
  await creditTip(tx,{id,kind:"rider",payer:t.payerId,partner:t.riderId,gross:t.amountPaise,net:t.riderNetPaise,share:t.platformSharePaise,paymentId:t.providerPaymentId,mode:t.providerMode,admin:adminId});
  await tx.riderTipPayment.update({where:{id},data:{status:"WALLET_CREDITED",refundedAt:new Date()}});
  return {status:"WALLET_CREDITED"};
 },{timeout:25000});
}
