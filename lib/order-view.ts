export type PaymentFilter = "all" | "paid" | "unpaid";
export type HistoryFilter = "all" | "delivered" | "cancelled";
export const orderPageSize = 10;
export const paymentFilter = (value?:unknown):PaymentFilter => value==="paid" || value==="unpaid" ? value : "all";
export const historyFilter = (value?:unknown):HistoryFilter => value==="delivered" || value==="cancelled" ? value : "all";
export const historyStatuses = (value: HistoryFilter) =>
  value==="delivered" ? ["DELIVERED" as const] : value==="cancelled" ? ["CANCELLED" as const] :
  ["DELIVERED" as const,"CANCELLED" as const,"FAILED" as const];

// Only captured payments are confirmed. Do not suggest paying again during review or a refund.
export function paymentLabel(status?:string) {
  switch(status){
    case "CAPTURED": return "Paid";
    case "PENDING": return "Unpaid";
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
export function orderLabel(status:string) {
  return status==="DELIVERED"?"Delivered":status==="CANCELLED"?"Cancelled":status==="FAILED"?"Failed":status.toLowerCase().replaceAll("_"," ").replace(/^./,c=>c.toUpperCase());
}
