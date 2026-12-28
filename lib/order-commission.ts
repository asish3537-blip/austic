// Additional Paustik commission: once per captured, delivered marketplace order.
// The order's final billed INR total is the basis, not food cost or a new checkout fee.
export const ORDER_COMMISSION_BPS=500;
export const orderCommissionPolicy={postDeliveryCommissionBps:ORDER_COMMISSION_BPS} as const;
export const ORDER_COMMISSION_REFERENCE="post-delivery-commission:";
export function hasOrderCommission(snapshot:unknown){
 return !!snapshot&&typeof snapshot==="object"&&"postDeliveryCommissionBps" in snapshot&&snapshot.postDeliveryCommissionBps===ORDER_COMMISSION_BPS;
}
export function allocateOrderCommission(totalPaise:number,kitchenPaise:number,riderPaise:number){
 if(![totalPaise,kitchenPaise,riderPaise].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error("Invalid commission amounts");
 const sum=kitchenPaise+riderPaise;
 if(!Number.isSafeInteger(sum))throw Error("Invalid partner earnings");
 const target=Number((BigInt(totalPaise)*BigInt(ORDER_COMMISSION_BPS)+BigInt(5000))/BigInt(10000));
 const charged=Math.min(target,sum);
 // Split proportionally to earnings after existing fees. Round once; assign any rounding residue to the rider.
 const kitchen=sum===0?0:Number((BigInt(charged)*BigInt(kitchenPaise)+BigInt(Math.floor(sum/2)))/BigInt(sum));
 const rider=charged-kitchen;
 return {targetPaise:target,chargedPaise:charged,kitchenPaise:kitchen,riderPaise:rider,shortfallPaise:target-charged,kitchenNetPaise:kitchenPaise-kitchen,riderNetPaise:riderPaise-rider};
}
export function commissionEligible(order:{status:string;paymentStatus:string;currency:string;orderNumber:string;policySnapshot:unknown},blocked=false){
 return order.status==="DELIVERED"&&order.paymentStatus==="CAPTURED"&&order.currency==="INR"&&!order.orderNumber.startsWith("TEST-")&&hasOrderCommission(order.policySnapshot)&&!blocked;
}
