import { randomUUID } from "node:crypto";
import { isCashOrder } from "@/lib/cod";
import { lockWallet } from "@/lib/marketplace-rules";
import { prisma } from "@/lib/prisma";
import { razorpayConfig, razorpayRequest } from "@/lib/razorpay";
import { razorpayOrderReference, readRazorpayOrderReference } from "@/lib/razorpay-order-reference";

export function weeklyCheckoutAvailable() {
  return process.env.PAUSTIK_WEEKLY_CHECKOUT_TEST_ENABLED === "1"
    && process.env.VERCEL_ENV !== "production"
    && razorpayConfig()?.id.startsWith("rzp_test_") === true
    && Boolean(process.env.RAZORPAY_WEBHOOK_SECRET?.trim());
}

const closed = (status:string) => ["CANCELLED","FAILED","DELIVERED"].includes(status);
const paise = (payments:{amount:{mul(n:number):{toFixed(n:number):string}}}[]) =>
  payments.reduce((sum,payment)=>sum+Number(payment.amount.mul(100).toFixed(0)),0);

export async function createWeeklyCheckout(subscriptionId:string,customerId:string) {
  if(!weeklyCheckoutAvailable())throw new Error("Test checkout unavailable.");
  const config=razorpayConfig()!;
  return prisma.$transaction(async tx=>{
    await lockWallet(tx,customerId);
    const subscription=await tx.subscription.findFirst({
      where:{id:subscriptionId,customerId,status:"ACTIVE",customer:{email:{endsWith:"@paustik.invalid"}}},
      include:{weeklyPayment:{include:{payments:{include:{order:true}}}},orders:{include:{payments:true}}},
    });
    if(!subscription)throw new Error("This subscription is unavailable.");
    if(subscription.weeklyPayment){
      const group=subscription.weeklyPayment;
      const providerOrderId=readRazorpayOrderReference(group.providerOrderRef,"test");
      if(!providerOrderId||group.capturedAt||group.payments.some(row=>row.status!=="PENDING"||closed(row.order.status)))throw new Error("Review your subscription payments first.");
      return {key:config.id,providerOrderId,amount:group.amountPaise,currency:"INR",description:"Weekly meal plan · Test"};
    }
    const orders=subscription.orders.filter(order=>!closed(order.status)&&order.paymentStatus==="PENDING");
    if(orders.length<2||orders.length>7)throw new Error("This plan has no combined payable balance.");
    const allocations=orders.map(order=>{
      const pending=order.payments.filter(payment=>payment.status==="PENDING");
      const payment=pending[0];
      if(pending.length!==1||!order.orderNumber.startsWith("TEST-LIFE-")||isCashOrder(order.policySnapshot)||order.currency!=="INR"||payment.currency!=="INR"
        ||payment.weeklyPaymentId||payment.providerPaymentId||payment.idempotencyKey||payment.amount.lte(0)||!payment.amount.eq(order.totalAmount)){
        throw new Error("An order needs individual payment review.");
      }
      return payment;
    });
    const amount=paise(allocations);
    if(!Number.isSafeInteger(amount)||amount>2_147_483_647)throw new Error("The combined amount is outside the supported range.");
    const id=randomUUID();
    const remote=await razorpayRequest("orders",{amount,currency:"INR",receipt:id,partial_payment:false});
    if(!/^order_[A-Za-z0-9]+$/.test(remote.id)||remote.amount!==amount||remote.currency!=="INR")throw new Error("The gateway response did not match the plan.");
    await tx.weeklyPayment.create({data:{id,subscriptionId,amountPaise:amount,providerOrderRef:razorpayOrderReference("test",remote.id)}});
    const updated=await tx.payment.updateMany({
      where:{id:{in:allocations.map(row=>row.id)},status:"PENDING",weeklyPaymentId:null,providerPaymentId:null,idempotencyKey:null},
      data:{weeklyPaymentId:id,provider:"razorpay"},
    });
    if(updated.count!==allocations.length)throw new Error("The plan balance changed during checkout.");
    return {key:config.id,providerOrderId:remote.id as string,amount,currency:"INR",description:"Weekly meal plan · Test"};
  },{timeout:20000});
}

export async function recordWeeklyReceipt(providerOrderId:string,paymentId:string,database=prisma) {
  if(!weeklyCheckoutAvailable())return null;
  const matched=await database.weeklyPayment.findUnique({
    where:{providerOrderRef:razorpayOrderReference("test",providerOrderId)},
    include:{subscription:{select:{customerId:true}}},
  });
  if(!matched)return null;
  const remote=await razorpayRequest("payments/"+encodeURIComponent(paymentId));
  if(remote.id!==paymentId||remote.order_id!==providerOrderId||remote.currency!=="INR"||remote.amount!==matched.amountPaise)throw new Error("The captured amount does not match the plan.");
  if(remote.status!=="captured"||remote.captured!==true)return {paid:false};
  return database.$transaction(async tx=>{
    await lockWallet(tx,matched.subscription.customerId);
    const group=await tx.weeklyPayment.findUniqueOrThrow({where:{id:matched.id},include:{payments:{include:{order:true}}}});
    if(group.capturedAt){
      if(group.providerPaymentId!==paymentId)throw new Error("A different receipt already settled this plan.");
      return {paid:true};
    }
    if(group.payments.length<2||paise(group.payments)!==group.amountPaise||group.payments.some(row=>
      row.status!=="PENDING"||row.order.paymentStatus!=="PENDING"||row.order.customerId!==matched.subscription.customerId
      ||row.order.subscriptionId!==group.subscriptionId||row.currency!=="INR"||isCashOrder(row.order.policySnapshot)))throw new Error("Subscription allocations need payment review.");
    const capturedAt=new Date();
    await tx.weeklyPayment.update({where:{id:group.id},data:{capturedAt,providerPaymentId:paymentId}});
    let refundReviewRequired=false;
    for(const row of group.payments){
      const orderClosed=closed(row.order.status);
      refundReviewRequired ||= orderClosed;
      await tx.payment.update({where:{id:row.id},data:{capturedAt,status:"CAPTURED"}});
      await tx.order.update({where:{id:row.orderId},data:{paymentStatus:"CAPTURED"}});
      await tx.paymentLedgerEntry.create({data:{paymentId:row.id,orderId:row.orderId,category:"CUSTOMER_CHARGE",amount:row.amount,currency:"INR",reference:"razorpay-weekly:"+paymentId,metadata:{weeklyPaymentId:group.id,providerOrderId,paymentMode:"test",refundReviewRequired:orderClosed}}});
      await tx.orderEvent.create({data:{orderId:row.orderId,status:row.order.status,detail:"Razorpay Test weekly payment allocated to this meal."}});
    }
    return {paid:true,refundReviewRequired};
  });
}
