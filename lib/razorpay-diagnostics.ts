// Log only fixed categories. Never log a provider body, payment identifier,
 // user identity, error message, key, signature or customer data.
const reasons:Record<string,string>={
 "This order has no payable balance.":"NO_PAYABLE_BALANCE",
 "Payment is available after pickup.":"QR_BEFORE_PICKUP_OR_MODE",
 "Pay the full subscription from Orders.":"FULL_PLAN_REQUIRED",
 "WEEKLY_PAYMENT_EXPIRED":"RESERVATION_EXPIRED",
 "Contact support to reconcile this order.":"BALANCE_RECONCILIATION_REQUIRED",
 "Trip amount needs reconciliation.":"TRIP_RECONCILIATION_REQUIRED",
 "WALLET_REVIEW":"WALLET_REVIEW",
 "PAYMENT_MODE_CHANGED":"PAYMENT_MODE_CHANGED",
 "PAYMENT_AMOUNT_CHANGED":"PAYMENT_AMOUNT_CHANGED",
 "Checkout response did not match the order.":"PROVIDER_ORDER_MISMATCH",
 "Razorpay could not complete the request.":"PROVIDER_REQUEST_REJECTED",
 "Razorpay is not configured.":"PROVIDER_CONFIG",
 "Unknown payment order.":"UNKNOWN_PROVIDER_ORDER",
 "Payment details do not match this order.":"PROVIDER_PAYMENT_MISMATCH",
 "Payment already changed. Contact support.":"PAYMENT_ALREADY_CHANGED"
};
export function checkoutFailureReason(error:unknown){
 if(!(error instanceof Error))return "UNKNOWN";
 if(Object.hasOwn(reasons,error.message))return reasons[error.message];
 if(error.name==="TimeoutError"||error.name==="AbortError")return "REQUEST_TIMEOUT";
 if("code" in error&&typeof error.code==="string"&&["P2002","P2028","P2034"].includes(error.code))return error.code;
 return "UNCLASSIFIED";
}
