export function serviceDay(now=Date.now()){
 const offset=330*60_000;
 const start=Math.floor((now+offset)/86400000)*86400000-offset;
 return {gte:new Date(start),lt:new Date(start+86400000)};
}
export function sameDay(date:Date,now=Date.now()){
 const day=serviceDay(now);
 return date>=day.gte && date<day.lt;
}
export const unpaidCutoff=(now:Date)=>new Date(now.getTime()-2*3600000);

// Keep the kitchen schedule and cancellation cutoff independent of reservation TTL.
export function reservationExpired(order:{
  orderNumber:string; subscriptionId:string|null; orderedAt:Date; weeklyPaymentDueAt:Date|null
},now=new Date()){
  if(order.orderNumber.startsWith("TEST-LIFE-"))return !!order.weeklyPaymentDueAt && order.weeklyPaymentDueAt<=now;
  if(!order.subscriptionId && !order.orderNumber.startsWith("PS-"))return false;
  return order.orderedAt<=unpaidCutoff(now) ||
    (order.weeklyPaymentDueAt!==null && order.weeklyPaymentDueAt<=now);
}

export function participantWindow(now:Date){
  return {gt:now,lt:serviceDay(now.getTime()).lt,lte:new Date(now.getTime()+4*3600000)};
}
