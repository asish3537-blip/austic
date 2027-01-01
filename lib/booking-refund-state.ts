type Allocation = {
  order: {status:string; paymentStatus:string};
  sourceRefund?: {status:string}|null;
};

export function bookingRefundState(rows:Allocation[], superseded=false) {
  const refunds=rows.filter(r=>r.sourceRefund);
  if(!superseded&&!refunds.length&&rows.length&&rows.every(r=>r.order.status==="CANCELLED"&&r.order.paymentStatus==="REFUNDED"))return {paid:true,walletCredited:true} as const;
  const cancelled=rows.some(r=>["CANCELLED","FAILED"].includes(r.order.status));
  if(!refunds.length&&!cancelled&&!superseded)return null;
  if(!refunds.length||refunds.some(r=>!["PENDING","PROCESSED"].includes(r.sourceRefund!.status)))
    return {paid:true,refundReviewRequired:true} as const;
  if(refunds.some(r=>r.sourceRefund?.status==="PENDING"))
    return {paid:true,refundPending:true} as const;
  return {paid:true,refundProcessed:true} as const;
}
