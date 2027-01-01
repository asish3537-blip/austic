import type {Prisma} from "@/app/generated/prisma/client";
import {readRazorpayOrderReference} from "@/lib/razorpay-order-reference";

export function choseOrderCredit(snapshot:unknown){
 return !!snapshot&&typeof snapshot==="object"&&"serviceWallet" in snapshot&&snapshot.serviceWallet===true;
}

// Caller holds the customer's wallet lock and writes the credit in this transaction.
export async function claimOrderCredit(tx:Prisma.TransactionClient,orderId:string,id:string,settlingGroup?:string){
 const status=settlingGroup?"PENDING":"CAPTURED";
 const p=await tx.payment.findFirst({where:{id,orderId,status,provider:"razorpay",currency:"INR"},include:{weeklyPayment:true,sourceRefund:true,order:true}});
 if(!p||!choseOrderCredit(p.order.policySnapshot)||p.sourceRefund||p.order.paymentStatus!==status||(settlingGroup&&p.weeklyPaymentId!==settlingGroup))throw Error("PAYMENT_REVIEW_REQUIRED");
 const group=p.weeklyPayment,ref=group?.providerOrderRef??p.idempotencyKey,receipt=group?.providerPaymentId??p.providerPaymentId;
 const amount=Math.round(Number(p.amount)*100);
 if(!ref||!receipt||!/^pay_[A-Za-z0-9]+$/.test(receipt)||!(readRazorpayOrderReference(ref,"live")||readRazorpayOrderReference(ref,"test"))
   ||!Number.isSafeInteger(amount)||amount<=0||amount>Math.round(Number(p.order.totalAmount)*100)
   ||(group&&(!group.capturedAt||group.supersededAt||amount>group.amountPaise))
   ||await tx.paymentLedgerEntry.findFirst({where:{orderId,OR:[{category:"REFUND"},{reference:{startsWith:"dispute:"}}]}})
   ||await tx.walletLedgerEntry.findFirst({where:{orderId,direction:"CREDIT"}}))throw Error("PAYMENT_REVIEW_REQUIRED");
 if(settlingGroup)return amount/100; // Receipt transaction finalises the pending allocation after closing the reservation.
 const claimed=await tx.payment.updateMany({where:{id,orderId,status:"CAPTURED",sourceRefund:null},data:{status:"REFUNDED"}});
 if(claimed.count!==1)throw Error("PAYMENT_REVIEW_REQUIRED");
 return amount/100;
}
