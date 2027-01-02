import {isQrPlan} from "./cod";
import {requiresFullPlanPayment} from "./full-plan-payment";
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

// The two-hour policy is opt-in at creation. Never shorten a pre-rollout booking.
type Reservation = {
  orderedAt: Date;
  weeklyPaymentDueAt: Date | null;
  policySnapshot?: unknown;
};

export function reservationDeadline(order: Reservation) {
  const policy = order.policySnapshot;
  if (!policy || typeof policy !== "object" || !("reservationMinutes" in policy) ||
      policy.reservationMinutes !== 120) return order.weeklyPaymentDueAt;
  const grouped="groupedCheckout" in policy&&policy.groupedCheckout===true&&"groupPaymentDeadline" in policy&&typeof policy.groupPaymentDeadline==="string"?Date.parse(policy.groupPaymentDeadline):NaN;
  const shared=requiresFullPlanPayment(policy)&&"planPaymentDeadline" in policy&&typeof policy.planPaymentDeadline==="string"?Date.parse(policy.planPaymentDeadline):NaN;
  return new Date(Math.min(Number.isFinite(shared)?shared:Infinity,Number.isFinite(grouped)?grouped:Infinity,order.orderedAt.getTime() + 7200000,
    order.weeklyPaymentDueAt?.getTime() ?? Infinity));
}

export function reservationExpired(order: Reservation & {
  orderNumber: string; subscriptionId: string | null;
}, now = new Date()) {
  if (isQrPlan({...order,policySnapshot:order.policySnapshot})) return false;
  if (order.orderNumber.startsWith("TEST-LIFE-")&&!requiresFullPlanPayment(order.policySnapshot)) return !!order.weeklyPaymentDueAt && order.weeklyPaymentDueAt <= now;
  if (!order.subscriptionId && !order.orderNumber.startsWith("PS-") && !(order.orderNumber.startsWith("PP-")&&order.policySnapshot&&typeof order.policySnapshot==="object"&&"groupedCheckout" in order.policySnapshot&&order.policySnapshot.groupedCheckout===true)) return false;
  const due = reservationDeadline(order);
  return due !== null && due <= now;
}

export function participantWindow(now:Date){
  return {gt:now,lt:serviceDay(now.getTime()).lt,lte:new Date(now.getTime()+4*3600000)};
}
