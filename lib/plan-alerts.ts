// All Paustik service dates use India time (UTC+05:30, no daylight saving).
const hour = 3_600_000;
export function planWindow(now = new Date()) {
  const start = Math.floor((now.getTime()+5.5*hour)/(24*hour))*24*hour-5.5*hour;
  return {gte:new Date(start),lte:new Date(Math.min(now.getTime()+4*hour,start+24*hour-1))};
}
// Keep non-subscription offers unchanged and already-started handovers accessible.
export function partnerPlanScope(now = new Date()) {
  return {OR:[{subscriptionId:null},{scheduledFor:planWindow(now),paymentStatus:"CAPTURED" as const},
    {status:{in:["PICKED_UP" as const,"OUT_FOR_DELIVERY" as const]}}]};
}
export function planDue(at:Date, now=new Date()) {
  const {gte,lte}=planWindow(now);
  return at>=gte && at<=lte;
}
export function planConfirmation(days:{amountDue:number;paymentDueAt:string}[]) {
  const pending=days.filter(day=>day.amountDue>0);
  if(!pending.length)return {title:"Your meal plan is subscribed",body:"View your selected meals and delivery dates."};
  const due=pending.reduce((sum,day)=>sum+Math.round(day.amountDue*100),0)/100;
  const deadline=new Date(Math.min(...pending.map(day=>Date.parse(day.paymentDueAt))));
  return {title:"Meal plan reserved · payment pending",body:"₹"+due.toFixed(2)+" outstanding. First deadline "+deadline.toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})+" IST."};
}
