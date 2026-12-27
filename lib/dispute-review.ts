import {prisma} from "./prisma";
import {lockWallet} from "./marketplace-rules";
import {razorpayConfig,razorpayRequest} from "./razorpay";
import {razorpayMode,readRazorpayOrderReference} from "./razorpay-order-reference";

// A dispute is a hold for review, never evidence that a source refund succeeded.
// Keep each provider transition append-only. A won/closed event alone cannot
// authorize another payment or release a previously disputed payout.
export async function recordDispute(entity:unknown){
 const config=razorpayConfig();
 if(!config||!entity||typeof entity!=="object")throw Error("DISPUTE_REVIEW");
 const e=entity as Record<string,unknown>;
 if(typeof e.id!=="string"||!/^disp_[a-zA-Z0-9]+$/.test(e.id)||typeof e.payment_id!=="string"||!/^pay_[a-zA-Z0-9]+$/.test(e.payment_id))throw Error("DISPUTE_REVIEW");
 const remote=await razorpayRequest("disputes/"+e.id);
 if(remote.id!==e.id||remote.payment_id!==e.payment_id||remote.currency!=="INR"||
   !Number.isSafeInteger(remote.amount)||remote.amount<=0||typeof remote.status!=="string"||
   !/^[a-z_]{1,40}$/.test(remote.status))throw Error("DISPUTE_REVIEW");
 const mode=razorpayMode(config.id);
 const rows=await prisma.payment.findMany({where:{provider:"razorpay",currency:"INR",capturedAt:{not:null},
  OR:[{providerPaymentId:e.payment_id},{weeklyPayment:{providerPaymentId:e.payment_id}}]},
  include:{weeklyPayment:true,order:{select:{customerId:true}}}});
 if(!rows.length || rows.some(r=>r.order.customerId!==rows[0].order.customerId ||
    !readRazorpayOrderReference(r.weeklyPayment?.providerOrderRef??r.idempotencyKey,mode) ||
    remote.amount>(r.weeklyPayment?.amountPaise??Number(r.amount.mul(100)))))throw Error("DISPUTE_REVIEW");
 await prisma.$transaction(async tx=>{
  await lockWallet(tx,rows[0].order.customerId);
  const partners=await tx.earning.findMany({where:{orderId:{in:rows.map(r=>r.orderId)}},select:{userId:true}});
  for(const id of [...new Set(partners.map(p=>p.userId))].sort())await lockWallet(tx,id);
  const reference="dispute:"+remote.id+":"+remote.status;
  let created=false;
  for(const row of rows){
   if(await tx.paymentLedgerEntry.findFirst({where:{paymentId:row.id,reference},select:{id:true}}))continue;
   await tx.paymentLedgerEntry.create({data:{orderId:row.orderId,paymentId:row.id,reference,category:"ADJUSTMENT",currency:"INR",amount:0,
    metadata:{reason:"DISPUTE_REVIEW",paymentMode:mode,providerStatus:remote.status,disputedCapturePaise:remote.amount}}});
   created=true;
  }
  if(!created)return;
  const admins=await tx.user.findMany({where:{role:"ADMIN",status:"ACTIVE"},select:{id:true}});
  if(admins.length)await tx.notification.createMany({data:admins.map(a=>({userId:a.id,kind:"PAYMENT",entityId:rows[0].orderId,
    title:"Payment dispute needs review",body:"Razorpay status "+remote.status+". Review all "+rows.length+" affected allocations and any in-flight transfers.",emailPending:false}))});
 });
}
