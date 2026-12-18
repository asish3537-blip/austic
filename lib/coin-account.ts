import {asapReservations} from "./asap-credit";
import type { Prisma } from "@/app/generated/prisma/client";
import {customerCoins,coinStatement} from "./customer-coins";
// Caller holds the same customer lock as wallet and order creation when spending.
export async function coinAccount(tx:Prisma.TransactionClient,customerId:string){
  const [delivered,orders,shipments]=await Promise.all([
    tx.order.findMany({where:{customerId,status:"DELIVERED",paymentStatus:"CAPTURED",currency:"INR",
        payments:{some:{currency:"INR",status:"CAPTURED",amount:{gt:0},capturedAt:{not:null},refundedAt:null,
          OR:[{provider:"razorpay",idempotencyKey:{startsWith:"razorpay:live:order_"},providerPaymentId:{startsWith:"pay_"}},{provider:"cash_on_delivery",providerPaymentId:{startsWith:"cod:"}}]},
          none:{status:{in:["REFUNDED","PARTIALLY_REFUNDED"]}}}},
        select:{id:true,orderNumber:true},orderBy:[{createdAt:"desc"},{id:"desc"}]}),
    tx.order.findMany({where:{customerId,currency:"INR",discountAmount:{gt:0},policySnapshot:{path:["coinsUsed"],gt:0}},select:{orderNumber:true,status:true,paymentStatus:true,policySnapshot:true},orderBy:{createdAt:"desc"}})
    ,asapReservations(tx,customerId)
  ]);
  for(const s of shipments)if(s.kind==="coins")orders.push({orderNumber:"ASAP · "+s.id.slice(0,8),status:s.status==="DELIVERED"?"DELIVERED":s.status==="CANCELLED"?"CANCELLED":"ORDER_PLACED",paymentStatus:"PENDING",policySnapshot:{coinsUsed:s.paise}});
  return coinStatement(customerCoins(delivered),orders);
}
