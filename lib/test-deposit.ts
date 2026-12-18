import type {Prisma} from "@/app/generated/prisma/client";
import {lockWallet} from "./marketplace-rules";
import {PILOT_TOPUP_LIMIT,pilotWalletEnabled} from "./pilot-wallet";
import {prisma} from "./prisma";
import {razorpayConfig,razorpayRequest,validRazorpaySignature} from "./razorpay";
import {z} from "zod";
const intent=z.object({userId:z.string().uuid(),amount:z.number().int().min(100).max(PILOT_TOPUP_LIMIT*100),providerOrderId:z.string().regex(/^order_[A-Za-z0-9]+$/)});
type Intent=z.infer<typeof intent>;
const key=(order:string)=>"test-deposit:"+order;
const prefix=(user:string)=>"pilot-topup:"+user+":";
export function depositConfig(){
 const config=razorpayConfig();
 return pilotWalletEnabled()&&config?.id.startsWith("rzp_test_")?config:null;
}
async function checkCap(tx:Prisma.TransactionClient,userId:string,paise:number){
 const total=await tx.walletLedgerEntry.aggregate({where:{userId,reference:{startsWith:prefix(userId)},direction:"CREDIT"},_sum:{amount:true}});
 if(Math.round(Number(total._sum.amount??0)*100)+paise>PILOT_TOPUP_LIMIT*100)throw Error("CREDIT_LIMIT");
}
export async function createDeposit(userId:string,requestId:string,amount:number){
 const config=depositConfig();
 if(!config)throw Error("TEST_DISABLED");
 const id="test-deposit-request:"+userId+":"+requestId;
 const existing=await prisma.checkoutReceipt.findUnique({where:{id}});
 if(existing){
   const saved=intent.parse(existing.response);
   if(saved.amount!==amount||saved.userId!==userId)throw Error("CREDIT_CONFLICT");
   return {key:config.id,providerOrderId:saved.providerOrderId,amount};
 }
 if(await prisma.checkoutReceipt.count({where:{id:{startsWith:"test-deposit-request:"+userId+":"},createdAt:{gte:new Date(Date.now()-600000)}}})>=10)throw Error("TOO_MANY");
 await prisma.$transaction(tx=>checkCap(tx,userId,amount));
 const remote=await razorpayRequest("orders",{amount,currency:"INR",receipt:requestId});
 if(remote.amount!==amount||remote.currency!=="INR")throw Error("BAD_ORDER");
 const data=intent.parse({userId,amount,providerOrderId:remote.id});
 await prisma.$transaction(async tx=>{
   await lockWallet(tx,userId);
   await checkCap(tx,userId,amount);
   await tx.checkoutReceipt.createMany({data:[id,key(data.providerOrderId)].map(ref=>({id:ref,requestHash:requestId,response:data}))});
 });
 return {key:config.id,providerOrderId:data.providerOrderId,amount};
}
export function matchesDeposit(d:Intent,paymentId:string,p:Record<string,unknown>){
 return p.id===paymentId&&p.order_id===d.providerOrderId&&p.amount===d.amount&&p.currency==="INR"&&p.status==="captured"&&p.captured===true&&p.amount_refunded===0&&!p.refund_status;
}
export async function creditDeposit(tx:Prisma.TransactionClient,d:Intent,paymentId:string){
 await lockWallet(tx,d.userId);
 const reference=prefix(d.userId)+d.providerOrderId;
 const existing=await tx.walletLedgerEntry.findUnique({where:{reference}});
 if(existing){
   if(existing.userId!==d.userId||existing.direction!=="CREDIT"||Math.round(Number(existing.amount)*100)!==d.amount||(existing.metadata as {paymentId?:string}|null)?.paymentId!==paymentId)throw Error("CREDIT_CONFLICT");
   return;
 }
 await checkCap(tx,d.userId,d.amount);
 await tx.walletLedgerEntry.create({data:{userId:d.userId,reference,currency:"INR",direction:"CREDIT",amount:d.amount/100,description:"Razorpay test top-up · no real money",metadata:{testCredit:true,withdrawable:false,paymentId,providerOrderId:d.providerOrderId}}});
}
// Webhook caller has already authenticated the raw body. Browser confirmations must
// additionally prove the order belongs to the signed-in customer.
export async function confirmDeposit(orderId:string,paymentId:string,customer?:{id:string;signature:string}){
 const config=depositConfig();
 if(!config)return null;
 const saved=await prisma.checkoutReceipt.findUnique({where:{id:key(orderId)}});
 if(!saved)return null;
 const d=intent.parse(saved.response);
 if(d.providerOrderId!==orderId||customer&&(customer.id!==d.userId||!validRazorpaySignature(d.providerOrderId+"|"+paymentId,customer.signature,config.secret)))throw Error("BAD_CONFIRMATION");
 const remote=await razorpayRequest("payments/"+encodeURIComponent(paymentId));
 if(!matchesDeposit(d,paymentId,remote))return {paid:false};
 await prisma.$transaction(tx=>creditDeposit(tx,d,paymentId));
 return {paid:true};
}
