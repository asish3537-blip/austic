import {isFulfillableCod} from "./cod";
export type PaymentFilter = "all" | "paid" | "unpaid";
export type CustomerPaymentFilter = PaymentFilter | "delivery";
export type HistoryFilter = "all" | "delivered" | "cancelled";
export const orderPageSize = 10;
export const paymentFilter = (value?:unknown):CustomerPaymentFilter => value==="paid" || value==="unpaid" || value==="delivery" ? value : "all";
export const historyFilter = (value?:unknown):HistoryFilter => value==="delivered" || value==="cancelled" ? value : "all";
export const historyStatuses = (value: HistoryFilter) =>
  value==="delivered" ? ["DELIVERED" as const] : value==="cancelled" ? ["CANCELLED" as const] :
  ["DELIVERED" as const,"CANCELLED" as const,"FAILED" as const];

// Only captured payments are confirmed. Do not suggest paying again during review or a refund.
export function paymentLabel(status?:string) {
  switch(status){
    case "CAPTURED": return "Paid";
    case "PENDING": return "Payment pending";
    case "PAY_LATER": return "Pay later";
    case "MIXED": return "Mixed payment status";
    case "FAILED": return "Payment failed";
    case "AUTHORIZED": return "Processing";
    case "PARTIALLY_REFUNDED": return "Partially refunded";
    case "REFUNDED": return "Refunded";
    default: return "Check payment";
  }
}
export function matchesPayment(status:string|undefined,filter:PaymentFilter) {
  return filter==="all" || (filter==="paid" ? status==="CAPTURED" : status==="PENDING" || status==="FAILED");
}
export function isPayLaterPending(row:{paymentStatus?:string;policySnapshot?:unknown;orderNumber?:string;subscriptionId?:string|null}){
  return row.paymentStatus==="PENDING"&&isFulfillableCod({...row,policySnapshot:row.policySnapshot});
}
export function matchesCustomerPayment(row:{paymentStatus?:string;policySnapshot?:unknown;orderNumber?:string;subscriptionId?:string|null},filter:CustomerPaymentFilter){
  const later=isPayLaterPending(row);
  return filter==="delivery"?later:filter==="all"||(!later&&matchesPayment(row.paymentStatus,filter));
}
export function orderLabel(status:string) {
  return status==="MIXED"?"Mixed":status==="DELIVERED"?"Delivered":status==="CANCELLED"?"Cancelled":status==="FAILED"?"Failed":status.toLowerCase().replaceAll("_"," ").replace(/^./,c=>c.toUpperCase());
}


// Keep subscription days together within a view; filtering may select only some
// days, but a plan is never represented by multiple top-level cards.
export function groupOrderDays<T extends {id:string;subscriptionId:string|null}>(rows:readonly T[]){
  const groups=new Map<string,T[]>();
  for(const row of rows){
    const key=row.subscriptionId?"plan-"+row.subscriptionId:"order-"+row.id;
    const existing=groups.get(key);
    if(existing)existing.push(row);else groups.set(key,[row]);
  }
  return Array.from(groups,([key,days])=>({key,days}));
}
export function groupedOrderCount<T extends {id:string;subscriptionId:string|null;paymentStatus:string}>(rows:readonly T[],filter:CustomerPaymentFilter){
  return groupOrderDays(rows.filter(row=>matchesCustomerPayment(row,filter))).length;
}
export function groupStatus(values:readonly string[]){
  return values.length&&values.every(value=>value===values[0])?values[0]:"MIXED";
}
