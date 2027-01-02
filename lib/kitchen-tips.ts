import {creditTip} from "./tip-credit";
import {lockWallet} from "./marketplace-rules";
import {randomUUID} from "node:crypto";
import type {KitchenTip,Prisma} from "@/app/generated/prisma/client";
import {prisma} from "@/lib/prisma";
import {razorpayConfig,razorpayRequest} from "@/lib/razorpay";
import {validRazorpaySignature} from "@/lib/razorpay-signature";
import {encryptUpi,decryptUpi,canonicalUtr,amountQr,parseUpi} from "@/lib/manual-upi";
import {maskTipUpi,splitKitchenTip,tipAvailable,tipCanRefund,tipEnvironment,type TipMode} from "@/lib/kitchen-tip-policy";

export type TipActor={id:string;role:string;status:string};
export type TipConfig={id:string;secret:string;mode:TipMode;keyHex:string;enabled:boolean};
export type TipGateway={config:()=>TipConfig|null;request:(path:string,payload?:unknown,refundKey?:string)=>Promise<unknown>};
const providerGateway:TipGateway={
 config:()=>{const c=razorpayConfig(),t=tipEnvironment(process.env,c);return c&&t?{...c,...t,enabled:t.mode==="test"||process.env.MOTHER_TIPS_ENABLED==="true"}:null;},
 request:razorpayRequest,
};
export class TipError extends Error{constructor(message:string,public status=409){super(message);}}
const orderRef=/^order_[A-Za-z0-9]+$/,paymentRef=/^pay_[A-Za-z0-9]+$/,refundRef=/^rfnd_[A-Za-z0-9]+$/;
type Tx=Prisma.TransactionClient;
type Obj=Record<string,unknown>;
function obj(v:unknown):Obj{if(!v||typeof v!=="object"||Array.isArray(v))throw Error("Invalid provider response");return v as Obj;}
function items(v:unknown):Obj[]{const a=obj(v).items;if(!Array.isArray(a))throw Error("Provider history unavailable");return a.map(obj);}
function actorRole(a:TipActor,role:string){if(a.status!=="ACTIVE"||a.role!==role)throw new TipError("Access denied.",403);}
function allowed(a:TipActor){if(a.status!=="ACTIVE"||!["CUSTOMER","MOTHER","ADMIN"].includes(a.role))throw new TipError("Access denied.",403);}
const opts={timeout:35000,maxWait:10000};
async function lock(tx:Tx,id:string){await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"kitchen-tip:"+id},0))`;}
const receipt=(id:string)=>"tip-"+id;
function publicTip(t:KitchenTip){return {id:t.id,orderId:t.orderId,mode:t.providerMode,grossPaise:t.grossPaise,kitchenPaise:t.kitchenPaise,platformPaise:t.platformPaise,paymentStatus:t.paymentStatus,payoutStatus:t.payoutStatus,refundedPaise:t.refundedPaise,capturedAt:t.capturedAt?.toISOString()??null,refundRequested:!!t.refundRequestedAt,disputed:!!t.disputedAt,createdAt:t.createdAt.toISOString()};}
export type TipView=ReturnType<typeof publicTip>;
const bankSelect={reference:true,kind:true,amountPaise:true,createdAt:true} as const;
type BankRow={reference:string;kind:string;amountPaise:number;createdAt:Date};
function partnerTip(t:KitchenTip,bank:BankRow[]=[]){return {...publicTip(t),maskedVpa:t.maskedVpa,refundReason:t.refundReason,payoutPaidAt:t.payoutPaidAt?.toISOString()??null,receipts:bank.map(b=>({...b,createdAt:b.createdAt.toISOString()}))};}
export type PartnerTipView=ReturnType<typeof partnerTip>&{orderNumber:string;kitchenName:string;beneficiaryName:string;claimedByMe:boolean};
async function audit(tx:Tx,a:TipActor,t:KitchenTip,action:string,newValue:Prisma.InputJsonObject){await tx.adminActivityLog.create({data:{adminId:a.id,entityType:"KITCHEN_TIP",entityId:t.id,action,newValue}});}
async function approvedMother(tx:Tx,id:string){const p=await tx.motherProfile.findUnique({where:{userId:id},select:{verificationStatus:true,user:{select:{role:true,status:true}}}});return p?.verificationStatus==="APPROVED"&&p.user.role==="MOTHER"&&p.user.status==="ACTIVE";}
async function eligibleOrder(tx:Tx,actor:TipActor,orderId:string,mode:TipMode){
 const o=await tx.order.findFirst({where:{id:orderId,customerId:actor.id},select:{id:true,orderNumber:true,status:true,paymentStatus:true,currency:true,motherId:true,mother:{select:{userId:true,verificationStatus:true,user:{select:{role:true,status:true}}}},kitchen:{select:{motherId:true,verificationStatus:true}},customer:{select:{email:true}},productRequest:{select:{id:true}}}});
 if(!o)throw new TipError("Order not found.",404);
 const real=!o.orderNumber.startsWith("TEST-")&&!o.customer.email.toLowerCase().endsWith("@paustik.invalid");
 return {eligible:o.status==="DELIVERED"&&o.paymentStatus==="CAPTURED"&&o.currency==="INR"&&!o.productRequest&&(mode==="test"||real)&&o.mother.verificationStatus==="APPROVED"&&o.mother.user.role==="MOTHER"&&o.mother.user.status==="ACTIVE"&&o.kitchen.motherId===o.motherId&&o.kitchen.verificationStatus==="APPROVED",beneficiaryId:o.mother.userId};
}
export function createKitchenTipService(gateway:TipGateway=providerGateway){
 const config=()=>{const c=gateway.config();if(!c)throw new TipError("Tip checkout is currently unavailable.",503);return c;};
 const mode=()=>gateway.config()?.mode??"live";
 function assertMode(t:KitchenTip){if(t.providerMode!==mode())throw new TipError("Tip not found.",404);}
 function key(t:KitchenTip){const c=config();if(c.mode!==t.providerMode)throw new TipError("Payment mode needs review.");return Buffer.from(c.keyHex,"hex");}
 async function withTip<T>(id:string,work:(tx:Tx,t:KitchenTip)=>Promise<T>){
  const f=await prisma.kitchenTip.findUnique({where:{id},select:{orderId:true,providerMode:true}});if(!f||f.providerMode!==mode())throw new TipError("Tip not found.",404);
  return prisma.$transaction(async tx=>{await lock(tx,f.orderId);const t=await tx.kitchenTip.findUniqueOrThrow({where:{id}});assertMode(t);return work(tx,t);},opts);
 }
 async function byCustomer(tx:Tx,a:TipActor,orderId:string){
  const t=await tx.kitchenTip.findFirst({where:{orderId,providerMode:mode(),order:{customerId:a.id}}});
  if(!t)throw new TipError("Tip not found.",404);return t;
 }
 async function applyCapture(tx:Tx,t:KitchenTip,r:Obj,paymentId:string){
  assertMode(t);
  if(!paymentRef.test(paymentId)||r.id!==paymentId||r.order_id!==t.providerOrderId||r.currency!=="INR"||r.amount!==t.grossPaise)throw Error("Tip payment details do not match");
  if(t.providerPaymentId&&t.providerPaymentId!==paymentId)throw Error("Conflicting tip payment id");
  if(!["captured","refunded"].includes(String(r.status))||r.captured!==true){if(t.paymentStatus!=="PENDING")throw Error("Recorded payment needs review");return t;}
  const n=r.amount_refunded;
  if(typeof n!=="number"||!Number.isSafeInteger(n)||n<0||n>t.grossPaise)throw Error("Invalid refunded amount");
  const refundedPaise=Math.max(n,t.refundedPaise),paymentStatus=t.paymentStatus==="WALLET_CREDITED"&&refundedPaise>0?"REVIEW":refundedPaise===t.grossPaise?"REFUNDED":refundedPaise>0||t.disputedAt?"REVIEW":t.paymentStatus==="PENDING"?"CAPTURED":t.paymentStatus;
  return tx.kitchenTip.update({where:{id:t.id},data:{providerPaymentId:paymentId,capturedAt:t.capturedAt??new Date(),paymentStatus,refundedPaise,...(paymentStatus==="REFUNDED"?{refundedAt:t.refundedAt??new Date()}:{})}});
 }
 async function capture(tx:Tx,t:KitchenTip,paymentId:string){config();if(!paymentRef.test(paymentId))throw new TipError("Invalid payment reference.",400);return applyCapture(tx,t,obj(await gateway.request("payments/"+paymentId)),paymentId);}
 async function inspectOrder(tx:Tx,t:KitchenTip){
  config();const all=items(await gateway.request("orders/"+t.providerOrderId+"/payments"));
  const paid=all.filter(p=>p.captured===true&&["captured","refunded"].includes(String(p.status)));
  if(paid.length>1)throw Error("Multiple captures require review");
  if(paid.length===1){if(typeof paid[0].id!=="string")throw Error("Missing payment reference");return {tip:await applyCapture(tx,t,paid[0],paid[0].id),awaiting:false};}
  if(t.paymentStatus!=="PENDING")throw Error("Recorded payment missing at provider");
  return {tip:t,awaiting:all.some(p=>p.status==="authorized")};
 }
 async function verifyRefund(tx:Tx,t:KitchenTip,r:Obj,own:boolean){
  if(typeof r.id!=="string"||!refundRef.test(r.id)||r.payment_id!==t.providerPaymentId||r.currency!=="INR"||typeof r.amount!=="number"||!Number.isSafeInteger(r.amount)||r.amount<=0||r.amount>t.grossPaise||!["pending","processed","failed"].includes(String(r.status)))throw Error("Invalid refund receipt");
  if(own&&(r.receipt!==receipt(t.id)||r.amount!==t.grossPaise||(t.providerRefundId&&t.providerRefundId!==r.id)))throw Error("Refund reference mismatch");
  if(await tx.walletLedgerEntry.findUnique({where:{reference:"tip-credit:"+t.providerMode+":"+t.providerPaymentId}}))return tx.kitchenTip.update({where:{id:t.id},data:{paymentStatus:"REVIEW",disputedAt:new Date()}});
  if(r.status==="processed"&&r.amount===t.grossPaise)return tx.kitchenTip.update({where:{id:t.id},data:{providerRefundId:r.id,paymentStatus:"REFUNDED",refundedPaise:t.grossPaise,refundedAt:t.refundedAt??new Date()}});
  if(t.paymentStatus==="REFUNDED")return t;
  if(own&&r.status==="pending"&&t.paymentStatus==="REFUND_PENDING"&&!t.disputedAt&&t.refundedPaise===0)return tx.kitchenTip.update({where:{id:t.id},data:{providerRefundId:r.id,paymentStatus:"REFUND_PENDING"}});
  if(!own&&r.status==="failed")return t;
  return tx.kitchenTip.update({where:{id:t.id},data:{...(own?{providerRefundId:r.id}:{}),paymentStatus:"REVIEW"}});
 }
 async function inspectPaid(tx:Tx,t:KitchenTip){
  if(!t.providerPaymentId)return (await inspectOrder(tx,t)).tip;
  let cur=await capture(tx,t,t.providerPaymentId);
  const list=items(await gateway.request("payments/"+t.providerPaymentId+"/refunds?count=100"));
  const ours=list.find(r=>r.receipt===receipt(t.id));
  if(ours)cur=await verifyRefund(tx,cur,ours,true);
  if(cur.paymentStatus==="REFUNDED"&&!cur.providerRefundId){const full=list.find(r=>r.status==="processed"&&r.amount===t.grossPaise);if(full)cur=await verifyRefund(tx,cur,full,false);}
  if(list.some(r=>r.status!=="failed"&&r.receipt!==receipt(t.id))&&cur.paymentStatus==="CAPTURED")cur=await tx.kitchenTip.update({where:{id:t.id},data:{paymentStatus:"REVIEW"}});
  return cur;
 }
 async function runRefund(id:string,send:boolean){
  return withTip(id,async(tx,t)=>{
   if(!t.providerPaymentId||!["REFUND_PENDING","REVIEW","REFUNDED"].includes(t.paymentStatus))throw new TipError("No approved tip refund to check.");
   config();const path="payments/"+t.providerPaymentId;const r=obj(await gateway.request(path));const cur=await applyCapture(tx,t,r,t.providerPaymentId);
   const list=items(await gateway.request(path+"/refunds?count=100"));
   const existing=list.find(x=>x.receipt===receipt(t.id));
   if(existing)return verifyRefund(tx,cur,existing,true);
   if(cur.paymentStatus==="REFUNDED")return cur;
   if(t.providerRefundId){const remote=obj(await gateway.request(path+"/refunds/"+t.providerRefundId));return verifyRefund(tx,cur,remote,remote.receipt===receipt(t.id));}
   if(!send)return cur;
   if(cur.paymentStatus!=="REFUND_PENDING"||cur.disputedAt||cur.refundedPaise!==0||["CLAIMED","PAID"].includes(cur.payoutStatus)||list.length!==0||r.status!=="captured"||r.captured!==true)return tx.kitchenTip.update({where:{id:t.id},data:{paymentStatus:"REVIEW"}});
   let refund:Obj;
   try{refund=obj(await gateway.request(path+"/refund",{amount:t.grossPaise,speed:"normal",receipt:receipt(t.id)},"paustik-kitchen-tip-"+t.id));}
   catch(error){const retry=items(await gateway.request(path+"/refunds?count=100")).find(x=>x.receipt===receipt(t.id));if(!retry)throw error;refund=retry;}
   return verifyRefund(tx,cur,refund,true);
  });
 }
 function checkReference(v:string){try{return canonicalUtr(v);}catch{throw new TipError("Enter a valid bank reference.",400);}}
 return {
  configMode:()=>gateway.config()?.mode??null,
  collectionEnabled:()=>!!gateway.config()?.enabled,
  async status(a:TipActor,orderId:string){
   actorRole(a,"CUSTOMER");const o=await eligibleOrder(prisma,a,orderId,mode()),t=await prisma.kitchenTip.findFirst({where:{orderId,providerMode:mode()}});
   return {eligible:o.eligible,enabled:!!gateway.config()?.enabled,mode:mode(),tip:t?publicTip(t):null};
  },
  async checkout(a:TipActor,orderId:string,amount:number){
   actorRole(a,"CUSTOMER");const c=config();if(!c.enabled)throw new TipError("Tip checkout is currently unavailable.",503);
   let split;try{split=splitKitchenTip(amount);}catch{throw new TipError("Tip must be between ₹1 and ₹500.",400);}
   return prisma.$transaction(async tx=>{await lock(tx,orderId);const o=await eligibleOrder(tx,a,orderId,c.mode);if(!o.eligible)throw new TipError("Only delivered, paid meals are eligible for tips.");
    let t=await tx.kitchenTip.findUnique({where:{orderId}});
    if(t){
     assertMode(t);if(t.grossPaise!==amount)throw new TipError("A tip checkout already exists. Use its original amount.");
     if(t.paymentStatus!=="PENDING")return {tip:publicTip(t),checkout:null,awaiting:false};
     const check=await inspectOrder(tx,t);t=check.tip;
     if(t.paymentStatus!=="PENDING"||check.awaiting)return {tip:publicTip(t),checkout:null,awaiting:check.awaiting};
    }else{
     const id=randomUUID(),r=obj(await gateway.request("orders",{amount,currency:"INR",receipt:receipt(id),partial_payment:false,notes:{paustik_flow:"mother_kitchen_tip"}}));
     if(typeof r.id!=="string"||!orderRef.test(r.id)||r.amount!==amount||r.currency!=="INR"||r.receipt!==receipt(id))throw Error("Invalid tip provider order");
     t=await tx.kitchenTip.create({data:{id,orderId,beneficiaryId:o.beneficiaryId,...split,providerMode:c.mode,providerOrderId:r.id}});
    }
    return {tip:publicTip(t),checkout:{key:c.id,amount:t.grossPaise,currency:"INR",providerOrderId:t.providerOrderId},awaiting:false};
   },opts);
  },
  async confirm(a:TipActor,orderId:string,paymentId:string,signature:string){
   actorRole(a,"CUSTOMER");const c=config();return prisma.$transaction(async tx=>{await lock(tx,orderId);const t=await byCustomer(tx,a,orderId);if(!validRazorpaySignature(t.providerOrderId+"|"+paymentId,signature,c.secret))throw new TipError("Payment signature could not be verified.",400);return publicTip(await capture(tx,t,paymentId));},opts);
  },
  async reconcile(a:TipActor,orderId:string){
   actorRole(a,"CUSTOMER");return prisma.$transaction(async tx=>{await lock(tx,orderId);return publicTip(await inspectPaid(tx,await byCustomer(tx,a,orderId)));},opts);
  },
  async requestRefund(a:TipActor,orderId:string,reason:string,wallet=false){
   if(wallet&&process.env.PAUSTIK_PAY_REFUND_CREDIT!=="true")throw new TipError("Wallet refunds unavailable.");
   actorRole(a,"CUSTOMER");if(reason.trim().length<3||reason.length>240)throw new TipError("Enter a short refund reason.",400);
   return prisma.$transaction(async tx=>{await lock(tx,orderId);const t=await byCustomer(tx,a,orderId);if(t.refundRequestedAt)return publicTip(t);
    if(!tipCanRefund(t))throw new TipError("Refund needs support review after payout claim or a dispute.");
    return publicTip(await tx.kitchenTip.update({where:{id:t.id},data:{refundRequestedAt:new Date(),refundReason:reason.trim(),...(wallet?{paymentStatus:"CREDIT_REQUESTED"}:{})}}));
   },opts);
  },
  async requestPayout(a:TipActor,id:string,raw:string){
   actorRole(a,"MOTHER");let vpa;try{vpa=parseUpi(raw);}catch{throw new TipError("Enter a valid UPI ID.",400);}
   return withTip(id,async(tx,t)=>{
    if(t.beneficiaryId!==a.id)throw new TipError("Tip not found.",404);
    if(!await approvedMother(tx,a.id))throw new TipError("Approved Mother Kitchen access required.",403);
    const k=key(t);
    if(t.payoutStatus==="REQUESTED"&&t.encryptedVpa&&decryptUpi(k,t.id,t.beneficiaryId,t.encryptedVpa)===vpa)return partnerTip(t);
    if(!tipAvailable(t)||!["NONE","REJECTED"].includes(t.payoutStatus))throw new TipError("Tip is not eligible for payout.");
    return partnerTip(await tx.kitchenTip.update({where:{id},data:{payoutStatus:"REQUESTED",encryptedVpa:encryptUpi(k,t.id,t.beneficiaryId,vpa),maskedVpa:maskTipUpi(vpa),payoutRequestedAt:new Date()}}));
   });
  },
  async adminInspect(a:TipActor,id:string){
   actorRole(a,"ADMIN");return withTip(id,async(tx,t)=>{
    if(!t.encryptedVpa||!["REQUESTED","CLAIMED"].includes(t.payoutStatus)||(t.payoutStatus==="CLAIMED"&&t.claimAdminId!==a.id))throw new TipError("Payout not available for review.");
    const checked=await inspectPaid(tx,t);
    const vpa=decryptUpi(key(t),t.id,t.beneficiaryId,t.encryptedVpa);
    await audit(tx,a,t,"KITCHEN_TIP_DESTINATION_INSPECTED",{amountPaise:t.kitchenPaise,mode:t.providerMode});
    return {vpa:tipAvailable(checked)?vpa:null,amountPaise:t.kitchenPaise,claimed:t.payoutStatus==="CLAIMED",mode:t.providerMode,held:!tipAvailable(checked),qr:t.payoutStatus==="CLAIMED"&&t.providerMode==="live"&&tipAvailable(checked)?amountQr(vpa,t.kitchenPaise):null};
   });
  },
  async claimPayout(a:TipActor,id:string,input:{beneficiaryName:string;settlementReference:string;amountPaise:number;verifiedFundsPaise:number}){
   actorRole(a,"ADMIN");const ref=checkReference(input.settlementReference);
   return withTip(id,async(tx,t)=>{
    if(t.payoutStatus==="CLAIMED"&&t.claimAdminId===a.id){if(t.claimBeneficiaryName!==input.beneficiaryName.trim()||t.settlementReference!==ref||t.verifiedFundsPaise!==input.verifiedFundsPaise||t.kitchenPaise!==input.amountPaise)throw new TipError("Payout claim already recorded.");return {tip:partnerTip(t),claimed:true};}
    if(t.payoutStatus!=="REQUESTED"||!t.encryptedVpa||!tipAvailable(t)||!await approvedMother(tx,t.beneficiaryId)||input.amountPaise!==t.kitchenPaise||!Number.isSafeInteger(input.verifiedFundsPaise)||input.verifiedFundsPaise<t.kitchenPaise||input.verifiedFundsPaise>2_000_000_000||input.beneficiaryName.trim().length<3||input.beneficiaryName.length>80)throw new TipError("Payout is not eligible for claim.");
    const checked=await inspectPaid(tx,t);if(!tipAvailable(checked))return {tip:partnerTip(checked),claimed:false};
    decryptUpi(key(t),t.id,t.beneficiaryId,t.encryptedVpa);
    const row=await tx.kitchenTip.update({where:{id},data:{payoutStatus:"CLAIMED",claimAdminId:a.id,claimBeneficiaryName:input.beneficiaryName.trim(),settlementReference:ref,verifiedFundsPaise:input.verifiedFundsPaise,payoutClaimedAt:new Date()}});
    await audit(tx,a,t,"KITCHEN_TIP_PAYOUT_CLAIMED",{amountPaise:t.kitchenPaise,settlementReference:ref,mode:t.providerMode});
    return {tip:partnerTip(row),claimed:true};
   });
  },
  async bankReceipt(a:TipActor,id:string,kind:"PAYMENT"|"NO_DEBIT"|"REVERSAL",raw:string,amount:number){
   actorRole(a,"ADMIN");const ref=checkReference(raw);
   return withTip(id,async(tx,t)=>{
    if(t.claimAdminId!==a.id||amount!==t.kitchenPaise)throw new TipError("Only the claiming admin can reconcile the exact payout.");
    const prior=await tx.kitchenTipBankReceipt.findUnique({where:{tipId_kind:{tipId:id,kind}}});
    if(prior){if(prior.reference!==ref||prior.amountPaise!==amount)throw new TipError("Receipt already recorded.");return partnerTip(t,await tx.kitchenTipBankReceipt.findMany({where:{tipId:id},select:bankSelect}));}
    if(kind==="REVERSAL"?t.payoutStatus!=="PAID":t.payoutStatus!=="CLAIMED")throw new TipError("Payout is not in the required state.");
    // The original external transfer might precede a later provider refund.
    // Record truth, never submit another transfer or silently restore funds.
    if(await tx.kitchenTipBankReceipt.findUnique({where:{reference:ref}})||await tx.manualBankReceipt.findUnique({where:{reference:ref}})||await tx.payout.findFirst({where:{providerUtr:ref},select:{id:true}}))throw new TipError("Bank reference already recorded.");
    await tx.kitchenTipBankReceipt.create({data:{tipId:id,reference:ref,kind,amountPaise:amount,adminId:a.id}});
    const row=await tx.kitchenTip.update({where:{id},data:{payoutStatus:kind==="PAYMENT"?"PAID":kind==="REVERSAL"?"REVERSED":"NO_DEBIT",...(kind==="PAYMENT"?{payoutPaidAt:new Date()}:{})}});
    await audit(tx,a,t,"KITCHEN_TIP_BANK_"+kind,{reference:ref,amountPaise:amount,mode:t.providerMode,paymentStatus:t.paymentStatus});
    return partnerTip(row,await tx.kitchenTipBankReceipt.findMany({where:{tipId:id},select:bankSelect}));
   });
  },
  async adminAction(a:TipActor,id:string,action:"approve_credit"|"reject_payout"|"approve_refund"|"reject_refund"|"retry_refund"|"check_payment"){
   actorRole(a,"ADMIN");
   if(action==="retry_refund")return partnerTip(await runRefund(id,true));
   const updated=await withTip(id,async(tx,t)=>{
    if(action==="check_payment")return inspectPaid(tx,t);
    if(action==="reject_payout"){
     if(t.payoutStatus==="REJECTED")return t;
     if(t.payoutStatus!=="REQUESTED")throw new TipError("Only unclaimed payouts can be declined.");
     await audit(tx,a,t,"KITCHEN_TIP_PAYOUT_REJECTED",{mode:t.providerMode});return tx.kitchenTip.update({where:{id},data:{payoutStatus:"REJECTED"}});
    }
    if(action==="approve_credit"){
     if(t.paymentStatus==="WALLET_CREDITED")return t;
     if(!t.refundRequestedAt||t.paymentStatus!=="CREDIT_REQUESTED"||!t.providerPaymentId||t.providerRefundId||!tipCanRefund({...t,paymentStatus:"CAPTURED"}))throw new TipError("Credit needs review.");
     const order=await tx.order.findUniqueOrThrow({where:{id:t.orderId},select:{customerId:true}});
     await lockWallet(tx,order.customerId);
     const paid=await capture(tx,t,t.providerPaymentId);
     if(paid.paymentStatus!=="CREDIT_REQUESTED"||paid.refundedPaise||items(await gateway.request("payments/"+t.providerPaymentId+"/refunds?count=100")).length)throw new TipError("Refund needs reconciliation.");
     await creditTip(tx,{kind:"kitchen",id:t.id,payer:order.customerId,partner:t.beneficiaryId,gross:t.grossPaise,net:t.kitchenPaise,share:t.platformPaise,paymentId:t.providerPaymentId,mode:t.providerMode,admin:a.id});
     return tx.kitchenTip.update({where:{id},data:{paymentStatus:"WALLET_CREDITED",refundedAt:new Date(),...(t.payoutStatus==="REQUESTED"?{payoutStatus:"REJECTED"}:{})}});
    }
    if(action==="reject_refund"){
     if(!t.refundRequestedAt)return t;if(!["CAPTURED","CREDIT_REQUESTED"].includes(t.paymentStatus))throw new TipError("Refund is already in provider review.");
     await audit(tx,a,t,"KITCHEN_TIP_REFUND_REJECTED",{reason:t.refundReason??""});return tx.kitchenTip.update({where:{id},data:{refundRequestedAt:null,refundReason:null,paymentStatus:"CAPTURED"}});
    }
    if(action==="approve_refund"){
     if(["REFUND_PENDING","REFUNDED"].includes(t.paymentStatus))return t;
     if(!t.refundRequestedAt||!tipCanRefund(t))throw new TipError("Refund needs review before payout or dispute.");
     const checked=await inspectPaid(tx,t);if(!tipCanRefund(checked))return checked;
     await audit(tx,a,t,"KITCHEN_TIP_REFUND_APPROVED",{amountPaise:t.grossPaise,source:"original_payment_method",mode:t.providerMode});
     return tx.kitchenTip.update({where:{id},data:{paymentStatus:"REFUND_PENDING",...(t.payoutStatus==="REQUESTED"?{payoutStatus:"REJECTED"}:{})}});
    }
    throw new TipError("Unknown action.",400);
   });
   if(action==="approve_refund"&&updated.paymentStatus==="REFUND_PENDING")return partnerTip(await runRefund(id,true));
   return partnerTip(updated);
  },
  async list(a:TipActor,page:number){
   allowed(a);if(a.role==="CUSTOMER")throw new TipError("Access denied.",403);
   const where:Prisma.KitchenTipWhereInput={providerMode:mode(),...(a.role==="MOTHER"?{beneficiaryId:a.id,paymentStatus:{not:"PENDING"}}:{})};
   const rows=await prisma.kitchenTip.findMany({where,orderBy:[{createdAt:"desc"},{id:"desc"}],skip:(page-1)*25,take:26,include:{order:{select:{orderNumber:true,kitchen:{select:{name:true}}}},beneficiary:{select:{name:true}},bankReceipts:{select:bankSelect}}});
   return {rows:rows.slice(0,25).map(t=>({...partnerTip(t,t.bankReceipts),orderNumber:t.order.orderNumber,kitchenName:t.order.kitchen.name,beneficiaryName:t.beneficiary.name,claimedByMe:t.claimAdminId===a.id})),more:rows.length>25,mode:mode()};
  },
  async getReceipt(a:TipActor,id:string){
   allowed(a);const t=await prisma.kitchenTip.findFirst({where:{id,providerMode:mode(),paymentStatus:{not:"PENDING"},...(a.role==="CUSTOMER"?{order:{customerId:a.id}}:a.role==="MOTHER"?{beneficiaryId:a.id}:{})},include:{order:{select:{orderNumber:true,kitchen:{select:{name:true}}}},beneficiary:{select:{name:true}},bankReceipts:{select:bankSelect}}});
   if(!t)throw new TipError("Receipt not found.",404);
   return {...publicTip(t),orderNumber:t.order.orderNumber,kitchenName:t.order.kitchen.name,beneficiaryName:t.beneficiary.name,providerPaymentId:t.providerPaymentId,providerRefundId:t.providerRefundId,refundedAt:t.refundedAt?.toISOString()??null,maskedVpa:a.role==="CUSTOMER"?null:t.maskedVpa,receipts:a.role==="CUSTOMER"?[]:partnerTip(t,t.bankReceipts).receipts};
  },
  // Use the merchant's existing verified webhook. Unknown order/payment IDs
  // fall through to the existing meal/weekly/ASAP handlers unchanged.
  async webhookCapture(providerOrderId:string,paymentId:string){
   if(!gateway.config()||!orderRef.test(providerOrderId)||!paymentRef.test(paymentId))return null;
   const f=await prisma.kitchenTip.findFirst({where:{providerOrderId,providerMode:mode()},select:{id:true}});if(!f)return null;
   const t=await withTip(f.id,(tx,t)=>capture(tx,t,paymentId));return {paid:t.paymentStatus!=="PENDING"};
  },
  async webhookAuthorized(providerOrderId:string){
   if(!gateway.config()||!orderRef.test(providerOrderId))return false;
   return !!await prisma.kitchenTip.findFirst({where:{providerOrderId,providerMode:mode()},select:{id:true}});
  },
  async webhookRefund(refundId:unknown,paymentId:unknown){
   if(!gateway.config()||typeof refundId!=="string"||!refundRef.test(refundId)||typeof paymentId!=="string"||!paymentRef.test(paymentId))return false;
   const f=await prisma.kitchenTip.findFirst({where:{providerPaymentId:paymentId,providerMode:mode()},select:{id:true}});if(!f)return false;
   await withTip(f.id,async(tx,t)=>{const r=obj(await gateway.request("payments/"+paymentId+"/refunds/"+refundId));if(r.id!==refundId)throw Error("Refund id mismatch");return verifyRefund(tx,await capture(tx,t,paymentId),r,r.receipt===receipt(t.id));});return true;
  },
  async webhookDispute(paymentId:unknown){
   if(!gateway.config()||typeof paymentId!=="string"||!paymentRef.test(paymentId))return false;
   const f=await prisma.kitchenTip.findFirst({where:{providerPaymentId:paymentId,providerMode:mode()},select:{id:true}});if(!f)return false;
   await withTip(f.id,(tx,t)=>tx.kitchenTip.update({where:{id:t.id},data:{disputedAt:t.disputedAt??new Date(),paymentStatus:t.paymentStatus==="REFUNDED"?"REFUNDED":"REVIEW"}}));return true;
  },
 };
}
export const kitchenTips=createKitchenTipService();
