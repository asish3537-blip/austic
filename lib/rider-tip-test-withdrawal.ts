import {prisma} from "@/lib/prisma";
import {lockWallet} from "@/lib/marketplace-rules";
import {tipConfig,tipParticipants} from "@/lib/rider-tips";
import {razorpayRequest} from "@/lib/razorpay";
import {manualConfig,manualScope,decryptUpi} from "@/lib/manual-upi";
type User={id:string;role:string;status:string};
type Action="settle"|"request"|"claim"|"paid"|"reject"|"reverse";
function validateCapture(row:{providerPaymentId:string|null;providerOrderId:string|null;amountPaise:number},remote:Record<string,unknown>){
 if(!row.providerPaymentId||!row.providerOrderId||remote.id!==row.providerPaymentId||remote.order_id!==row.providerOrderId||remote.amount!==row.amountPaise||remote.currency!=="INR"||remote.status!=="captured"||remote.captured!==true||remote.amount_refunded!==0)throw Error("UNVERIFIED");
 // Provider fee may be unavailable in test mode. Never invent a fee or treat test settlement as bank cash.
 const fee=remote.fee,tax=remote.tax;
 if(fee==null&&tax==null)return {testFeePaise:null,testTaxPaise:null};
 if(typeof fee!=="number"||!Number.isSafeInteger(fee)||fee<0||typeof tax!=="number"||!Number.isSafeInteger(tax)||tax<0||tax>fee)throw Error("UNVERIFIED_FEE");
 return {testFeePaise:fee,testTaxPaise:tax};
}
export async function testTipWithdrawal(user:User,action:Action,id:string,destinationId?:string){
 const cfg=manualConfig();
 if(!tipConfig()||!cfg||user.status!=="ACTIVE")throw Error("DISABLED");
 if((action==="request"?user.role!=="DELIVERY_AGENT":user.role!=="ADMIN"))throw Error("FORBIDDEN");
 const initial=await prisma.riderTipPayment.findUniqueOrThrow({where:{id}});
 if(initial.providerMode!=="test")throw Error("FORBIDDEN");
 if(action==="request"&&initial.riderId!==user.id)throw Error("FORBIDDEN");
 let remote:Record<string,unknown>|null=null;
 // Check provider evidence again before reserving and before simulation of payment.
 // No provider POST or transfer call exists in this module.
 if(["settle","request","paid"].includes(action)){
  if(!initial.providerPaymentId||!/^pay_[A-Za-z0-9]+$/.test(initial.providerPaymentId))throw Error("UNVERIFIED");
  remote=await razorpayRequest("payments/"+initial.providerPaymentId);
  validateCapture(initial,remote!);
 }
 return prisma.$transaction(async tx=>{
  for(const owner of [...new Set([initial.payerId,initial.riderId])].sort())await lockWallet(tx,owner);
  const tip=await tx.riderTipPayment.findUniqueOrThrow({where:{id}});
  if(tip.providerMode!=="test"||tip.providerPaymentId!==initial.providerPaymentId||tip.riderId!==initial.riderId)throw Error("CHANGED");
  if(remote)validateCapture(tip,remote);
  const audit=(action:string,value:import("@/app/generated/prisma/client").Prisma.InputJsonObject)=>tx.adminActivityLog.create({data:{adminId:user.id,entityType:"RIDER_TIP_TEST",entityId:id,action,newValue:value}});
  const w=tip.testWithdrawalId?await tx.riderTipTestWithdrawal.findUniqueOrThrow({where:{id:tip.testWithdrawalId}}):null;
  if(action==="settle"){
   if(tip.status==="SETTLED_TEST")return {status:tip.status};
   if(tip.status!=="CAPTURED_HELD"||w||tip.testSettledAt)throw Error("CHANGED");
   const parties=await tipParticipants(tx,tip.deliveryKind as "MEAL"|"ASAP",tip.deliveryId);
   if(parties.riderId!==tip.riderId||!parties.payers.includes(tip.payerId))throw Error("UNVERIFIED");
   const fees=validateCapture(tip,remote!);
   await tx.riderTipPayment.update({where:{id},data:{...fees,status:"SETTLED_TEST",testSettledAt:new Date(),testSettledBy:user.id}});
   await audit("SIMULATED_SETTLEMENT",{gross:tip.amountPaise,rider:tip.riderNetPaise,platform:tip.platformSharePaise,fee:fees.testFeePaise,tax:fees.testTaxPaise});
   return {status:"SETTLED_TEST",...fees};
  }
  if(action==="request"){
   if(tip.status==="WITHDRAWAL_RESERVED_TEST"&&w&&w.destinationId===destinationId&&w.riderId===user.id)return {status:tip.status,withdrawalId:w.id};
   if(tip.status!=="SETTLED_TEST"||w||tip.riderId!==user.id||!tip.testSettledAt||tip.riderNetPaise>cfg.limit)throw Error("CHANGED");
   const profile=await tx.deliveryAgentProfile.findUnique({where:{userId:user.id}});
   const dest=await tx.payoutDestination.findFirst({where:{id:destinationId,userId:user.id,providerScope:manualScope,kind:"UPI",active:true}});
   if(profile?.verificationStatus!=="APPROVED"||!dest)throw Error("DESTINATION");
   const secret=await tx.manualUpiDestination.findUnique({where:{destinationId:dest.id}});
   if(!secret||secret.userId!==user.id)throw Error("DESTINATION");
   // Validate authenticated encrypted address, but never reveal or generate a payable QR in test withdrawal.
   decryptUpi(cfg.key,dest.id,user.id,secret.encryptedVpa);
   const created=await tx.riderTipTestWithdrawal.create({data:{tipId:id,riderId:user.id,destinationId:dest.id,amountPaise:tip.riderNetPaise,status:"REQUESTED"}});
   await tx.riderTipPayment.update({where:{id},data:{status:"WITHDRAWAL_RESERVED_TEST",testWithdrawalId:created.id}});
   return {status:"WITHDRAWAL_RESERVED_TEST",withdrawalId:created.id};
  }
  if(!w||w.tipId!==id||w.riderId!==tip.riderId||w.amountPaise!==tip.riderNetPaise)throw Error("CHANGED");
  if(action==="claim"){
   if(w.status==="CLAIMED"&&w.adminId===user.id)return {status:w.status};
   if(tip.status!=="WITHDRAWAL_RESERVED_TEST"||w.status!=="REQUESTED")throw Error("CHANGED");
   await tx.riderTipTestWithdrawal.update({where:{id:w.id},data:{status:"CLAIMED",adminId:user.id}});
   await audit("SIMULATED_WITHDRAWAL_CLAIM",{withdrawalId:w.id,amount:w.amountPaise});return {status:"CLAIMED"};
  }
  if(action==="paid"){
   if(w.status==="SIMULATED_PAID"&&w.adminId===user.id&&tip.status==="WITHDRAWN_TEST")return {status:w.status,receipt:w.simulatedReceipt};
   if(tip.status!=="WITHDRAWAL_RESERVED_TEST"||w.status!=="CLAIMED"||w.adminId!==user.id)throw Error("CHANGED");
   const dest=await tx.payoutDestination.findFirst({where:{id:w.destinationId,userId:w.riderId,providerScope:manualScope,active:true}});
   if(!dest)throw Error("DESTINATION");
   const receipt="TEST-ONLY-"+w.id;
   await tx.riderTipTestWithdrawal.update({where:{id:w.id},data:{status:"SIMULATED_PAID",simulatedReceipt:receipt}});
   await tx.riderTipPayment.update({where:{id},data:{status:"WITHDRAWN_TEST"}});
   await audit("SIMULATED_WITHDRAWAL_PAID",{withdrawalId:w.id,receipt,amount:w.amountPaise});return {status:"SIMULATED_PAID",receipt};
  }
  if(action==="reject"||action==="reverse"){
   if((action==="reject"&&tip.status==="WITHDRAWAL_RESERVED_TEST"&&w.status==="REQUESTED")||(action==="reverse"&&tip.status==="WITHDRAWN_TEST"&&w.status==="SIMULATED_PAID"&&w.adminId===user.id)){
    const status=action==="reject"?"REJECTED":"REVERSED";
    await tx.riderTipTestWithdrawal.update({where:{id:w.id},data:{status,adminId:user.id}});
    await tx.riderTipPayment.update({where:{id},data:{status:"SETTLED_TEST",testWithdrawalId:null}});
    await audit("SIMULATED_WITHDRAWAL_"+status,{withdrawalId:w.id,amount:w.amountPaise});return {status};
   }
  }
  throw Error("CHANGED");
 });
}
