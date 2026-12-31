import {issueWalletQr,matchesWalletQr} from "@/lib/paustik-pay-qr";
import {isQrTrip,verifyTripBalance} from "@/lib/cod";
import {NextResponse} from "next/server";
import {z} from "zod";
import {getCurrentUser} from "@/lib/auth";
import {rejectCrossOrigin} from "@/lib/http";
import {readBoundedBody} from "@/lib/request-body";
import {prisma} from "@/lib/prisma";
import {lockWallet} from "@/lib/marketplace-rules";
import {checkoutFunds} from "@/lib/pilot-wallet";
import {codProvider,isFulfillableCod} from "@/lib/cod";
import {scheduleEntityPush} from "@/lib/web-push";
const input=z.object({orderId:z.string().uuid(),amountPaise:z.number().int().positive().max(100000000),issueQr:z.literal(true).optional(),token:z.string().max(90).optional()}).strict();
const reply=(data:object,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(request:Request){
 const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
 const actor=await getCurrentUser();
 if(!actor||!["CUSTOMER","DELIVERY_AGENT"].includes(actor.role)||actor.status!=="ACTIVE")return reply({error:"Active customer access required."},403);
 const parsed=input.safeParse(await readBoundedBody(request,1024).then(JSON.parse).catch(()=>null));
 if(!parsed.success)return reply({error:"Review and confirm your wallet amount."},400);
 const {orderId,amountPaise,issueQr,token}=parsed.data;
 const scan=actor.role==="DELIVERY_AGENT";
 const key=process.env.PAUSTIK_PAY_QR_KEY??"";
 if(scan!==!!token|| (scan&&issueQr) || ((scan||issueQr)&&(process.env.PAUSTIK_PAY_QR_ENABLED!=="true"||!/^[a-f0-9]{64}$/i.test(key))))return reply({error:"Wallet QR unavailable."},403);
 try{
  const result=await prisma.$transaction(async tx=>{
   const user=scan?(await tx.order.findFirst({where:{id:orderId,customer:{role:"CUSTOMER",status:"ACTIVE"},delivery:{agent:{userId:actor.id}}},select:{customer:{select:{id:true}}}}))?.customer:actor;
   if(!user)throw Error("Unavailable");
   await lockWallet(tx,user.id);
   const order=await tx.order.findFirst({where:{id:orderId,customerId:user.id},include:{payments:true,delivery:{include:{agent:{select:{userId:true}}}}}});
   if(!order||!isFulfillableCod(order)||order.currency.trim()!=="INR")throw Error("Order is not eligible for this wallet payment.");
   const ref="cod-wallet:"+order.id;
   const prior=await tx.walletLedgerEntry.findUnique({where:{reference:ref}});
   const [pending]=order.payments;
   if(prior){
    if(scan||issueQr)throw Error("Used wallet QR");
    if(prior.userId!==user.id||prior.orderId!==order.id||prior.direction!=="DEBIT"||Math.round(Number(prior.amount)*100)!==amountPaise)throw Error("Wallet credit was already applied. Refresh the order.");
    return {paid:order.paymentStatus==="CAPTURED",appliedPaise:amountPaise,remainingPaise:order.paymentStatus==="CAPTURED"?0:Math.round(Number(pending?.amount??0)*100),changed:false};
   }
   if(order.status!=="OUT_FOR_DELIVERY"||order.delivery?.status!=="OUT_FOR_DELIVERY"||order.paymentStatus!=="PENDING"||order.payments.length!==1||pending.status!=="PENDING"||pending.currency.trim()!=="INR"||pending.weeklyPaymentId||pending.idempotencyKey||pending.providerPaymentId||![codProvider,"razorpay"].includes(pending.provider))throw Error("Wallet payment is unavailable once online checkout is open. Check the existing payment instead.");
   if(isQrTrip(order.policySnapshot)){
    if(!order.delivery?.pickupAt||!order.delivery.agentId)throw Error("Pickup required before payment.");
    await verifyTripBalance(tx,order,pending);
   }
   const duePaise=Math.round(Number(pending.amount)*100);
   if(!Number.isSafeInteger(duePaise)||duePaise<=0||pending.amount.gt(order.totalAmount))throw Error("Order balance requires review.");
   const funds=await checkoutFunds(tx,user.id);
   const available=Math.round(funds.available*100),apply=Math.min(available,duePaise);
   if(funds.review||apply!==amountPaise||apply<=0)throw Error("Wallet balance changed. Review the current amount before confirming.");
   if(issueQr||scan){
    const rider=order.delivery.agent?.userId;
    if(!rider||!order.delivery.pickupAt||duePaise!==amountPaise||rider===user.id)throw Error("Unavailable");
    const trip={customer:user.id,rider,order:order.id,payment:pending.id,paise:duePaise};
    if(issueQr)return {...issueWalletQr(trip,key),changed:false};
    if(actor.id!==rider||!matchesWalletQr(token!,trip,key))throw Error("Invalid wallet authorization");
    const assigned=await tx.delivery.updateMany({where:{id:order.delivery.id,agentId:order.delivery.agentId,status:"OUT_FOR_DELIVERY"},data:{status:"OUT_FOR_DELIVERY"}});
    if(assigned.count!==1)throw Error("Assignment changed");
   }
   const remaining=duePaise-apply;
   await tx.walletLedgerEntry.create({data:{userId:user.id,orderId:order.id,direction:"DEBIT",amount:apply/100,currency:"INR",reference:ref,description:"Paustik Pay applied at delivery · "+order.orderNumber,metadata:{method:"COD_WALLET",...(scan?{qr:true,redeemedBy:actor.id}:{}),remainingPaise:remaining}}});
   // Keep the unopened intent for audit, but never represent wallet credit as a Razorpay cash capture.
   const debit=await tx.payment.updateMany({where:{id:pending.id,status:"PENDING",amount:pending.amount,idempotencyKey:null,providerPaymentId:null},data:remaining?{amount:remaining/100}:{status:"FAILED"}});
   if(debit.count!==1)throw Error("Payment changed");
   if(!remaining)await tx.order.update({where:{id:order.id},data:{paymentStatus:"CAPTURED"}});
   await tx.orderEvent.create({data:{orderId:order.id,actorUserId:user.id,status:order.status,detail:remaining?"Customer applied eligible wallet credit. Remaining balance must be verified online.":"Customer settled the remaining balance with eligible Paustik Pay wallet credit."}});
   const notices=[{userId:user.id,entityId:order.id,kind:"PAYMENT",title:remaining?"Wallet applied · balance due":"Payment verified",body:remaining?"Remaining balance ₹"+(remaining/100).toFixed(2)+". Finish payment securely before handover.":"Paustik Pay settled your remaining balance. You may now share your delivery code.",emailPending:false}];
   if(!remaining&&order.delivery.agent)notices.push({userId:order.delivery.agent.userId,entityId:order.id,kind:"PAYMENT",title:"Payment verified",body:order.orderNumber+" · Complete verified handover. Do not collect any money.",emailPending:false});
   await tx.notification.createMany({data:notices});
   return {paid:remaining===0,appliedPaise:apply,remainingPaise:remaining,changed:true};
  });
  if(result.changed)scheduleEntityPush([orderId]);
  return reply(scan?{paid:true}:result);
 }catch(e){return reply({error:e instanceof Error&&["Order is not eligible for this wallet payment.","Wallet credit was already applied. Refresh the order.","Wallet payment is unavailable once online checkout is open. Check the existing payment instead.","Order balance requires review.","Wallet balance changed. Review the current amount before confirming."].includes(e.message)?e.message:"Could not apply wallet credit. Refresh order and wallet before retrying."},409);}
}
