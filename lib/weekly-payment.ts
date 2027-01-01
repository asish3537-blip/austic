import {choseOrderCredit,claimOrderCredit} from "@/lib/order-wallet-refund";
import {bookingRefundState} from "@/lib/booking-refund-state";
import { allocateCapturedMeals } from "./captured-meal-stock";
import {combinedMeal} from "./full-plan-payment";
import {requiresFullPlanPayment} from "./full-plan-payment";
import {ensurePilotWallet} from "./pilot-wallet";
import {sameDay} from "@/lib/meal-dispatch-day";
import {receiptNotice} from "@/lib/meal-email-policy";
import { expireWeeklyMeal } from "@/lib/weekly-meal-deadlines";
import { reservationExpired } from "@/lib/meal-dispatch-day";
import { queueFullWeeklyRefund } from "@/lib/order-source-refund";
import { scheduleCourierOffers } from "@/lib/courier-offers";
import { scheduleEntityPush } from "@/lib/web-push";
import { randomUUID } from "node:crypto";
import { isCashOrder } from "@/lib/cod";
import { lockWallet } from "@/lib/marketplace-rules";
import { prisma } from "@/lib/prisma";
import { razorpayConfig, razorpayRequest } from "@/lib/razorpay";
import { razorpayMode, razorpayOrderReference, readRazorpayOrderReference } from "@/lib/razorpay-order-reference";

export function weeklyCheckoutMode() {
  const config = razorpayConfig();
  return config && process.env.RAZORPAY_WEBHOOK_SECRET?.trim() ? razorpayMode(config.id) : null;
}

export function weeklyCheckoutAvailable(email?: string) {
  const mode = weeklyCheckoutMode();
  if (mode === "live") return process.env.PAUSTIK_WEEKLY_CHECKOUT_ENABLED === "1" && process.env.VERCEL_ENV === "production"
    && Boolean(process.env.RAZORPAY_WEEKLY_WEBHOOK_SECRET?.trim());
  return mode === "test" && process.env.PAUSTIK_WEEKLY_CHECKOUT_TEST_ENABLED === "1"
    && process.env.VERCEL_ENV !== "production" && (!email || email.endsWith("@paustik.invalid"));
}

const MANUAL_CAPTURE_EXPIRY_MINUTES = 12;
const closed = (status:string) => ["CANCELLED","FAILED","DELIVERED"].includes(status);
const paise = (payments:{amount:{mul(n:number):{toFixed(n:number):string}}}[]) =>
  payments.reduce((sum,payment)=>sum+Number(payment.amount.mul(100).toFixed(0)),0);

export async function createWeeklyCheckout(subscriptionId:string,customerId:string,database=prisma) {
  if(!weeklyCheckoutAvailable())throw new Error("Weekly checkout unavailable.");
  const config=razorpayConfig()!;
  const mode=razorpayMode(config.id);
  const description=mode==="test"?"Weekly meal plan · Test":"Weekly meal plan";
  return database.$transaction(async tx=>{
    await lockWallet(tx,customerId);
    const subscription=await tx.subscription.findFirst({
      where:{id:subscriptionId,customerId,status:"ACTIVE",...(mode==="test"?{customer:{email:{endsWith:"@paustik.invalid"}}}:{})},
      include:{weeklyPayments:{where:{supersededAt:null},include:{payments:{include:{order:true}}}},orders:{include:{payments:true,walletEntries:{where:{userId:customerId},select:{direction:true,amount:true,reference:true,currency:true}}}}},
    });
    if(!subscription)throw new Error("This subscription is unavailable.");
    const combined=combinedMeal(subscription.policySnapshot);
    const fullPlan=requiresFullPlanPayment(subscription.policySnapshot);
    if(fullPlan&&subscription.orders.some(order=>closed(order.status)||order.paymentStatus!=="PENDING"||reservationExpired(order)))throw new Error("The subscription reservation has expired or changed.");
    const prior = subscription.weeklyPayments[0];
    const now = new Date();
    if(prior){
      const providerOrderId=readRazorpayOrderReference(prior.providerOrderRef,mode);
      if(!providerOrderId||prior.capturedAt)throw new Error("Review your subscription payments first.");
      const timedOut = prior.manualCapture && now.getTime() - prior.createdAt.getTime() >= MANUAL_CAPTURE_EXPIRY_MINUTES * 60_000;
      const changed = timedOut || prior.payments.some(row=>row.status!=="PENDING"||closed(row.order.status)||reservationExpired(row.order, now));
      if (!changed) return {key:config.id,providerOrderId,amount:prior.amountPaise,currency:"INR",description};
      // An authorization already selected for capture may still be processing.
      // Keep it as the only possible charge until its outcome has been verified.
      if (!prior.manualCapture) throw new Error("WEEKLY_PAYMENT_IN_PROGRESS");
      if (prior.capturePaymentId) {
        const payment = await razorpayRequest("payments/"+encodeURIComponent(prior.capturePaymentId));
        const safelyClosed = payment.id===prior.capturePaymentId && payment.order_id===providerOrderId
          && payment.captured===false && ["failed","refunded"].includes(payment.status);
        if (!safelyClosed) throw new Error("WEEKLY_PAYMENT_IN_PROGRESS");
      }
    }
    const orders=subscription.orders.filter(order=>!closed(order.status)&&order.scheduledFor>now&&!reservationExpired(order,now)&&order.paymentStatus==="PENDING");
    if(fullPlan&&orders.length!==subscription.orders.length)throw new Error("The entire subscription must be payable.");
    if(orders.length<(prior||combined?1:2)||orders.length>(combined?50:7))throw new Error("This plan has no combined payable balance.");
    let usesCredit=false;
    const allocations=orders.map(order=>{
      const pending=order.payments.filter(payment=>payment.status==="PENDING");
      const payment=pending[0];
      if(pending.length!==1||(mode==="test")!==order.orderNumber.startsWith("TEST-LIFE-")||isCashOrder(order.policySnapshot)||order.currency!=="INR"||payment.currency!=="INR"
        ||(payment.weeklyPaymentId && payment.weeklyPaymentId!==prior?.id)||payment.providerPaymentId||payment.idempotencyKey||payment.amount.lte(0)||payment.amount.gt(order.totalAmount)){
        throw new Error("An order needs individual payment review.");
      }
      if(fullPlan&&!combined&&!payment.amount.eq(order.totalAmount))throw new Error("The full subscription total must be paid.");
      if(!payment.amount.eq(order.totalAmount)){
        const [debit]=order.walletEntries;
        if(order.walletEntries.length!==1 || debit.direction!=="DEBIT" || debit.currency!=="INR"
          || debit.reference!=="subscription:"+subscriptionId+":order:"+order.id
          || !debit.amount.add(payment.amount).eq(order.totalAmount)) throw new Error("Check the wallet allocation for this meal.");
        usesCredit=true;
      }
      return payment;
    });
    if(usesCredit && mode==="live" && await ensurePilotWallet(tx,customerId))throw new Error("Wallet review required.");
    const amount=paise(allocations);
    if(!Number.isSafeInteger(amount)||amount>2_147_483_647)throw new Error("The combined amount is outside the supported range.");
    const id=randomUUID();
    const remote=await razorpayRequest("orders",{
      amount,currency:"INR",receipt:id,partial_payment:false,
      payment:{capture:"manual",capture_options:{manual_expiry_period:MANUAL_CAPTURE_EXPIRY_MINUTES,refund_speed:"normal"}},
    });
    if(!/^order_[A-Za-z0-9]+$/.test(remote.id)||remote.amount!==amount||remote.currency!=="INR")throw new Error("The gateway response did not match the plan.");
    if(prior){
      await tx.weeklyPayment.update({where:{id:prior.id},data:{supersededAt:now}});
      await tx.payment.updateMany({where:{weeklyPaymentId:prior.id,status:"PENDING"},data:{status:"FAILED"}});
    }
    await tx.weeklyPayment.create({data:{id,subscriptionId,amountPaise:amount,providerOrderRef:razorpayOrderReference(mode,remote.id),manualCapture:true}});
    for (const row of allocations) {
      if (row.weeklyPaymentId) {
        await tx.payment.create({data:{orderId:row.orderId,amount:row.amount,currency:row.currency,provider:"razorpay",weeklyPaymentId:id}});
      } else {
        const updated=await tx.payment.updateMany({
          where:{id:row.id,status:"PENDING",weeklyPaymentId:null,providerPaymentId:null,idempotencyKey:null},
          data:{weeklyPaymentId:id,provider:"razorpay"},
        });
        if(updated.count!==1)throw new Error("The plan balance changed during checkout.");
      }
    }
    return {key:config.id,providerOrderId:remote.id as string,amount,currency:"INR",description};
  },{timeout:20000});
}

type WeeklySettlement = { receiptId?:string; affectedOrderIds: string[]; fulfilmentOrderIds: string[] };
function dispatchWeeklySettlement({affectedOrderIds,fulfilmentOrderIds,receiptId}:WeeklySettlement) {
  if (affectedOrderIds.length) scheduleEntityPush(receiptId?[...affectedOrderIds,receiptId]:affectedOrderIds);
  if (fulfilmentOrderIds.length) scheduleCourierOffers(fulfilmentOrderIds);
}

export async function recordWeeklyReceipt(providerOrderId:string,paymentId:string,database=prisma,
  onSettlement = database === prisma ? dispatchWeeklySettlement : undefined) {
  const mode=weeklyCheckoutMode();
  if(!mode || (mode==="test" && process.env.VERCEL_ENV==="production"))return null;
  const matched=await database.weeklyPayment.findUnique({
    where:{providerOrderRef:razorpayOrderReference(mode,providerOrderId)},
    include:{subscription:{select:{customerId:true}}},
  });
  if(!matched)return null;
  const path = "payments/" + encodeURIComponent(paymentId);
  const matches = (value: { id:string; order_id:string; currency:string; amount:number }) =>
    value.id===paymentId && value.order_id===providerOrderId && value.currency==="INR" && value.amount===matched.amountPaise;
  let remote=await razorpayRequest(path);
  if(!matches(remote))throw new Error("The captured amount does not match the plan.");
  if (remote.status==="authorized" && matched.manualCapture) {
    const claimed = await database.$transaction(async tx=>{
      await lockWallet(tx,matched.subscription.customerId);
      const group=await tx.weeklyPayment.findUniqueOrThrow({where:{id:matched.id},include:{payments:{include:{order:true}}}});
      if(group.supersededAt || group.capturedAt) return false;
      if(group.capturePaymentId) return group.capturePaymentId===paymentId;
      if(group.payments.some(row=>row.status!=="PENDING" || row.order.paymentStatus!=="PENDING"
        || closed(row.order.status) || reservationExpired(row.order))) return false;
      await tx.weeklyPayment.update({where:{id:group.id},data:{capturePaymentId:paymentId}});
      return true;
    });
    if (!claimed) return {paid:false,checkoutChanged:true};
    try {
      remote = await razorpayRequest(path+"/capture",{amount:matched.amountPaise,currency:"INR"});
    } catch {
      // A timeout can occur after Razorpay accepts capture. Verify the same
      // payment before continuing, and never open a replacement on uncertainty.
      remote = await razorpayRequest(path);
    }
    if(!matches(remote))throw new Error("The captured amount does not match the plan.");
    // A timed-out capture may still be authorized at the provider. Keep the
    // payment claim and let the same signed authorization retry reconciliation.
    if(remote.status==="authorized")return {paid:false,capturePending:true};
  }
  if(remote.status!=="captured"||remote.captured!==true)return {paid:false};
  const settlement = await database.$transaction(async tx=>{
    await lockWallet(tx,matched.subscription.customerId);
    const group=await tx.weeklyPayment.findUniqueOrThrow({where:{id:matched.id},include:{payments:{include:{sourceRefund:{select:{status:true}},order:{include:{items:true,mother:{select:{userId:true}}}}}}}});
    if(group.capturedAt){
      if(group.providerPaymentId!==paymentId)throw new Error("A different receipt already settled this plan.");
      return {receipt:bookingRefundState(group.payments,!!group.supersededAt)??{paid:true},affectedOrderIds:[],fulfilmentOrderIds:mode==="live"&&!group.supersededAt
        ? group.payments.filter(row=>row.status==="CAPTURED"&&row.order.paymentStatus==="CAPTURED"&&!closed(row.order.status)).map(row=>row.orderId):[]};
    }
    if(group.payments.length<(group.manualCapture?1:2)||paise(group.payments)!==group.amountPaise||group.payments.some(row=>
      (!group.supersededAt && (row.status!=="PENDING"||row.order.paymentStatus!=="PENDING"))||row.order.customerId!==matched.subscription.customerId
      ||row.order.subscriptionId!==group.subscriptionId||row.currency!=="INR"||isCashOrder(row.order.policySnapshot)))throw new Error("Subscription allocations need payment review.");
    const capturedAt=new Date();
    let fullPlanInvalid=group.payments.some(row=>requiresFullPlanPayment(row.order.policySnapshot))&&group.payments.some(row=>closed(row.order.status)||reservationExpired(row.order,capturedAt));
    let walletCredited=false;
    if(!group.supersededAt&&!fullPlanInvalid&&group.payments.some(p=>combinedMeal(p.order.policySnapshot))){
      // A capacity race follows the consent bound to the accepted bill.
      fullPlanInvalid=!(await allocateCapturedMeals(tx,group.payments.flatMap(p=>p.order.items)));
      walletCredited=fullPlanInvalid&&group.payments.every(p=>choseOrderCredit(p.order.policySnapshot));
    }
    await tx.weeklyPayment.update({where:{id:group.id},data:{capturedAt,providerPaymentId:paymentId}});
    let refundPending=false;
    const fulfilmentOrderIds:string[]=[];
    for(const row of group.payments){
      if(walletCredited){
        const credit=await claimOrderCredit(tx,row.orderId,row.id,group.id);
        if(!await expireWeeklyMeal(tx,row.orderId,capturedAt,true,credit))throw Error("PAYMENT_REVIEW_REQUIRED");
        await tx.payment.update({where:{id:row.id},data:{status:"REFUNDED",capturedAt}});
        await tx.order.update({where:{id:row.orderId},data:{paymentStatus:"REFUNDED"}});
        await tx.paymentLedgerEntry.create({data:{paymentId:row.id,orderId:row.orderId,category:"CUSTOMER_CHARGE",amount:row.amount,currency:"INR",reference:"razorpay-weekly:"+paymentId,metadata:{weeklyPaymentId:group.id,providerOrderId,paymentMode:mode,walletCredited:true}}});
        continue;
      }
      const expired = !group.supersededAt && (fullPlanInvalid||reservationExpired(row.order,capturedAt)) ? await expireWeeklyMeal(tx, row.orderId, capturedAt,fullPlanInvalid) : false;
      const orderClosed=Boolean(group.supersededAt)||fullPlanInvalid||expired||closed(row.order.status);
      refundPending ||= orderClosed;
      await tx.payment.update({where:{id:row.id},data:{capturedAt,status:"CAPTURED"}});
      if(!group.supersededAt)await tx.order.update({where:{id:row.orderId},data:{paymentStatus:"CAPTURED",...(!orderClosed&&combinedMeal(row.order.policySnapshot)&&!(row.order.policySnapshot&&typeof row.order.policySnapshot==="object"&&"directPrepay" in row.order.policySnapshot&&row.order.policySnapshot.directPrepay===true)&&row.order.status==="ORDER_PLACED"?{status:"CONFIRMED" as const}:{})}});
      if(!orderClosed&&combinedMeal(row.order.policySnapshot)&&row.order.policySnapshot&&typeof row.order.policySnapshot==="object"&&"kind" in row.order.policySnapshot&&row.order.policySnapshot.kind==="PRODUCT")await tx.productRequest.updateMany({where:{orderId:row.orderId,status:"BOOKING_PENDING"},data:{status:"CONFIRMED",version:{increment:1}}});
      await tx.paymentLedgerEntry.create({data:{paymentId:row.id,orderId:row.orderId,category:"CUSTOMER_CHARGE",amount:row.amount,currency:"INR",reference:"razorpay-weekly:"+paymentId,metadata:{weeklyPaymentId:group.id,providerOrderId,paymentMode:mode,refundPending:orderClosed}}});
      if(orderClosed)await queueFullWeeklyRefund(tx,{...row,weeklyPayment:{...group,providerPaymentId:paymentId}});
      else if(mode==="live")fulfilmentOrderIds.push(row.orderId);
      if(!orderClosed && sameDay(row.order.scheduledFor))await tx.notification.create({data:{userId:row.order.mother.userId,entityId:row.orderId,kind:"ORDER",title:"Weekly meal paid",
        body:row.order.orderNumber+" is paid. Check your kitchen queue for the scheduled meal.",emailPending:false}});
      if(orderClosed)await tx.notification.create({data:{
        userId:matched.subscription.customerId,entityId:row.orderId,kind:"PAYMENT",title:"Weekly payment refund queued",
        body:"A refund to the original payment method was queued for "+row.order.orderNumber+"."
      }});
      await tx.orderEvent.create({data:{orderId:row.orderId,status:expired?"CANCELLED":row.order.status,detail:orderClosed?"Weekly payment arrived after closure. A refund to the original payment method was queued.":"Razorpay weekly payment allocated to this meal."}});
    }
    // Retain one confirmation. Render the live payment status when the customer opens it.
    if(!group.supersededAt && !refundPending&&!walletCredited){
      const updated=await tx.notification.updateMany({
        where:{userId:matched.subscription.customerId,entityId:group.subscriptionId,kind:"MEAL_PLAN"},
        data:{title:"Your meal plan is subscribed",body:"Payment received. View your selected meals and delivery dates."}
      });
      if(!updated.count)await tx.notification.create({data:{userId:matched.subscription.customerId,
        entityId:group.subscriptionId,kind:"MEAL_PLAN",title:"Your meal plan is subscribed",
        body:"Payment received. View your selected meals and delivery dates.",emailPending:false}});
    }
    // The capturedAt replay guard and wallet lock cover the receipt as well as the allocations.
    if(mode==="live"&&!refundPending&&!walletCredited)await tx.notification.create({data:receiptNotice(matched.subscription.customerId,group.id,"PLAN_RECEIPT")});
    return {receiptId:mode==="live"&&!walletCredited?group.id:undefined,receipt:{paid:true,refundPending,walletCredited},affectedOrderIds:mode==="live"?group.payments.map(row=>row.orderId):[],fulfilmentOrderIds};
  });
  // Dispatch only after the database transaction commits. Repeated gateway events
  // may retry eligible courier offers; their notification keys prevent duplicates.
  onSettlement?.(settlement);
  return settlement.receipt;
}
