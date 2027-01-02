import type {Prisma} from "@/app/generated/prisma/client";

export const codProvider = "cash_on_delivery";
export function isCashOrder(snapshot:unknown){
  return !!snapshot && typeof snapshot==="object" && "paymentMode" in snapshot && snapshot.paymentMode==="COD";
}
// Explicit one-time QR and newly versioned QR subscriptions may be prepared before payment.
// Legacy subscription COD records are not promoted by this policy.
export const singleMealCodPolicy={paymentMode:"COD",singleMealCodVersion:1} as const;
export const qrPlanPolicy={...singleMealCodPolicy,qrOnly:true,includesMealPlan:true,qrPlanVersion:1} as const;
export function isQrPlan(order:{policySnapshot:unknown;orderNumber?:string;subscriptionId?:string|null}){
 const p=order.policySnapshot;
 return !!order.subscriptionId&&order.orderNumber?.startsWith("PS-")===true&&!!p&&typeof p==="object"&&
   Object.entries(qrPlanPolicy).every(([key,value])=>Reflect.get(p,key)===value);
}
export function isFulfillableCod(order:{policySnapshot:unknown;orderNumber?:string;subscriptionId?:string|null}){
  return isQrPlan(order)||(!order.subscriptionId && isCashOrder(order.policySnapshot) && (order.orderNumber?.startsWith("PP-")===true ||
    (order.orderNumber?.startsWith("PS-")===true && typeof order.policySnapshot==="object" && order.policySnapshot!==null &&
      "singleMealCodVersion" in order.policySnapshot && order.policySnapshot.singleMealCodVersion===1)));
}
export function canFulfil(order:{paymentStatus:string;policySnapshot:unknown;orderNumber?:string;subscriptionId?:string|null}){
  return order.paymentStatus==="CAPTURED" || (order.paymentStatus==="PENDING" && isFulfillableCod(order));
}
export const fulfilmentFilter = {
  OR:[{paymentStatus:"CAPTURED"},{paymentStatus:"PENDING",
    policySnapshot:{path:["paymentMode"],equals:"COD"},
    payments:{some:{provider:{in:[codProvider,"razorpay"]},status:"PENDING",currency:"INR"}},
    OR:[{subscriptionId:null,orderNumber:{startsWith:"PP-"},productRequest:{isNot:null}},
      {subscriptionId:null,orderNumber:{startsWith:"PS-"},productRequest:null,bulkDeliveryRequest:null,policySnapshot:{path:["singleMealCodVersion"],equals:1}},
      {subscriptionId:{not:null},orderNumber:{startsWith:"PS-"},productRequest:null,bulkDeliveryRequest:null,
        AND:Object.entries(qrPlanPolicy).map(([key,value])=>({policySnapshot:{path:[key],equals:value}}))}]}]
} satisfies Prisma.OrderWhereInput;

// Called inside the locked delivery transaction, after successful handover verification.
// The rider holds this cash. It is neither a bank deposit nor a wallet credit.
export async function recordCash(tx:Prisma.TransactionClient,orderId:string,deliveryId:string,riderId:string,paise:number){
  const due=await tx.payment.findMany({where:{orderId},select:{id:true,amount:true,provider:true,status:true,currency:true}});
  const [p]=due;
  if(due.length!==1 || p.provider!==codProvider || p.status!=="PENDING" || p.currency!=="INR" ||
    !Number.isSafeInteger(paise)||paise<=0||!p.amount.mul(100).eq(paise))throw Error("CASH_MISMATCH");
  const reference="cod:"+deliveryId;
  const receipt=await tx.payment.updateMany({where:{id:p.id,orderId,status:"PENDING",provider:codProvider,
    order:{productRequest:{isNot:null},status:"OUT_FOR_DELIVERY",paymentStatus:"PENDING",totalAmount:p.amount,currency:"INR",
      policySnapshot:{path:["paymentMode"],equals:"COD"},delivery:{id:deliveryId,agent:{userId:riderId},status:"OUT_FOR_DELIVERY"}}},
    data:{providerPaymentId:reference,capturedAt:new Date(),status:"CAPTURED"}});
  if(receipt.count!==1)throw Error("CASH_MISMATCH");
  await tx.paymentLedgerEntry.create({data:{paymentId:p.id,orderId,category:"CUSTOMER_CHARGE",amount:p.amount,currency:"INR",
    reference,metadata:{method:"COD",riderId,deliveryId,settlement:"HELD_BY_RIDER"}}});
  await tx.order.update({where:{id:orderId},data:{paymentStatus:"CAPTURED"}});
}
export async function cancelCash(tx:Prisma.TransactionClient,orderId:string){
  const result=await tx.payment.updateMany({where:{orderId,provider:codProvider,status:"PENDING"},data:{status:"FAILED"}});
  if(result.count===1)await tx.order.update({where:{id:orderId},data:{paymentStatus:"FAILED"}});
}

export function isQrTrip(policy:unknown){
 return !!policy&&typeof policy==="object"&&"qrOnly" in policy&&policy.qrOnly===true;
}

// The only permitted reduction is the customer's committed, trip-specific wallet debit.
export async function verifyTripBalance(tx:Prisma.TransactionClient,
 order:{id:string;customerId:string;totalAmount:Prisma.Decimal;currency:string},
 payment:{amount:Prisma.Decimal;currency:string}){
 const difference=order.totalAmount.minus(payment.amount);
 if(order.currency!=="INR"||payment.currency!=="INR"||payment.amount.lte(0)||difference.lt(0))
  throw Error("Trip amount needs reconciliation.");
 const debit=await tx.walletLedgerEntry.findUnique({where:{reference:"cod-wallet:"+order.id}});
 if(!debit&&difference.isZero())return;
 const meta=debit?.metadata;
 if(!debit||debit.direction!=="DEBIT"||debit.userId!==order.customerId||debit.orderId!==order.id||
    debit.currency!=="INR"||!difference.gt(0)||!difference.eq(debit.amount)||
    !meta||typeof meta!=="object"||!("method" in meta)||meta.method!=="COD_WALLET"||
    typeof meta.remainingPaise!=="number"||!payment.amount.mul(100).eq(meta.remainingPaise))
  throw Error("Trip amount needs reconciliation.");
}
