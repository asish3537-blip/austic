import type { Prisma } from "@/app/generated/prisma/client";
import { positivePayTestMode } from "@/lib/positive-pay-mode";
import { earnedPoints } from "@/lib/positive-pay-rules";
// Called only under the same customer wallet lock as order completion/capture.
// Pilot test credits, manual cash, unverified payments and synthetic lifecycle
// fixtures are not eligible. This draft earns on verified Test gateway spend
// less delivery charges, capped at discounted food value. No live awards.
export async function awardTestPoints(tx:Prisma.TransactionClient,orderId:string){
  if(!positivePayTestMode())return;
  const policy=await tx.positivePayPolicy.findUnique({where:{id:"test"}});
  if(!policy?.pointsPerRupee)return;
  const order=await tx.order.findUnique({where:{id:orderId},include:{payments:true}});
  if(!order||order.status!=="DELIVERED"||order.paymentStatus!=="CAPTURED"||order.orderNumber.startsWith("TEST-LIFE-")||order.currency!=="INR")return;
  const paid=order.payments.filter(p=>p.provider==="razorpay"&&p.status==="CAPTURED"&&p.currency==="INR"&&p.capturedAt&&/^razorpay:test:order_[A-Za-z0-9]+$/.test(p.idempotencyKey??"")&&/^pay_[A-Za-z0-9]+$/.test(p.providerPaymentId??"")).reduce((sum,p)=>sum+Number(p.amount.mul(100).toFixed(0)),0);
  const delivery=Number(order.deliveryFee.mul(100).toFixed(0));
  const eligiblePaise=Math.max(0,Math.min(paid-delivery,Number(order.subtotal.minus(order.discountAmount).mul(100).toFixed(0))));
  if(!eligiblePaise)return;
  const rate=policy.pointsPerRupee,points=earnedPoints(eligiblePaise,rate);
  await tx.positivePayPointAward.upsert({where:{orderId},update:{},create:{orderId,userId:order.customerId,points,eligiblePaise,rate}});
}
