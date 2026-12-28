export function planConfirmation(days:{amountDue:number;paymentDueAt:string}[]) {
  const pending=days.filter(day=>day.amountDue>0);
  if(!pending.length)return {title:"Your meal plan is subscribed",body:"View your selected meals and delivery dates."};
  const due=pending.reduce((sum,day)=>sum+Math.round(day.amountDue*100),0)/100;
  const deadline=new Date(Math.min(...pending.map(day=>Date.parse(day.paymentDueAt))));
  return {title:"Meal plan reserved · payment pending",body:"₹"+due.toFixed(2)+" outstanding. Meals are reserved only; cooking starts after payment confirmation. First deadline "+deadline.toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})+" IST."};
}
