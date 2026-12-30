import {combinedMeal} from "./full-plan-payment";
import {isCashOrder} from "./cod";
import {reservationDeadline,reservationExpired} from "./meal-dispatch-day";
import {requiresFullPlanPayment} from "./full-plan-payment";

type PaymentRow={status:string;amount:unknown;weeklyPaymentId:string|null;idempotencyKey:string|null};
export type PendingOrderRow = {
 id:string;orderNumber:string;subscriptionId:string|null;status:string;paymentStatus:string;currency:string;policySnapshot:unknown;orderedAt:Date;scheduledFor:Date;weeklyPaymentDueAt:Date|null;totalAmount:unknown;
 kitchen:{name:string};items:{mealName:string;quantity:number}[];productRequest:{id:string}|null;payments:PaymentRow[];
 subscription:{status:string;policySnapshot:unknown;mealPlan:{mealCount:number}}|null;
};
export type PendingCartGroup={
 id:string;kitchen:string;kind:"meal"|"product"|"weekly";href:string;amountDue:number|null;deadline:string|null;
 orderId?:string;subscriptionId?:string;weeklyTest?:boolean;fullPlan?:boolean;payable:boolean;
 days:{id:string;orderNumber:string;scheduledFor:string;items:{mealName:string;quantity:number}[]}[];
};
export function pendingCartGroups(rows:PendingOrderRow[],options:{onlineReady:boolean;weeklyReady:boolean;weeklyTest:boolean},now=new Date()):PendingCartGroup[]{
 const groups=new Map<string,PendingOrderRow[]>();
 for(const row of rows){
  if(!["PENDING","AUTHORIZED"].includes(row.paymentStatus)||["CANCELLED","FAILED","DELIVERED"].includes(row.status)||row.currency.trim()!=="INR"||isCashOrder(row.policySnapshot)||reservationExpired(row,now))continue;
  const key=row.subscriptionId?"plan:"+row.subscriptionId:"order:"+row.id;
  groups.set(key,[...(groups.get(key)??[]),row]);
 }
 return [...groups.entries()].map(([id,parts])=>{
  parts.sort((a,b)=>a.scheduledFor.getTime()-b.scheduledFor.getTime()||a.id.localeCompare(b.id));
  const first=parts[0],weekly=Boolean(first.subscriptionId),fullPlan=requiresFullPlanPayment(first.subscription?.policySnapshot);
  const due=parts.map(r=>r.payments.filter(p=>p.status==="PENDING"||p.status==="AUTHORIZED"));
  const valid=due.every((p,i)=>p.length===1&&Number(p[0].amount)>0&&Number(p[0].amount)<=Number(parts[i].totalAmount)&&Number.isFinite(Number(p[0].amount)));
  const combined=combinedMeal(first.subscription?.policySnapshot);
  const dates=parts.map(reservationDeadline).filter((d):d is Date=>!!d);
  const payable=valid&&parts.every(r=>r.paymentStatus==="PENDING"&&r.payments.filter(p=>p.status==="PENDING").length===1)&&
   (weekly?(options.weeklyReady&&first.subscription?.status==="ACTIVE"&&parts.length<=(combined?50:7)&&parts.every(r=>r.scheduledFor>now)&&(!fullPlan||(parts.length===first.subscription.mealPlan.mealCount&&(combined||due.every((p,i)=>Math.round(Number(p[0].amount)*100)===Math.round(Number(parts[i].totalAmount)*100)))))&&
    parts.every(r=>r.orderNumber.startsWith("TEST-LIFE-")===options.weeklyTest)&&
    (combined||parts.length>=2||due.some(p=>Boolean(p[0]?.weeklyPaymentId)))&&due.every(p=>!p[0].idempotencyKey)):
    (options.onlineReady&&!due[0][0].weeklyPaymentId));
  const kind=weekly?"weekly":first.productRequest?"product":"meal";
  return {id,kitchen:first.kitchen.name,kind,href:weekly?"/customer/orders?plans=1#plan-"+first.subscriptionId:(kind==="product"?"/customer/purchases#order-":"/customer/orders#order-")+first.id,
   amountDue:valid?due.reduce((n,p)=>n+Math.round(Number(p[0].amount)*100),0)/100:null,deadline:dates.length?new Date(Math.min(...dates.map(d=>d.getTime()))).toISOString():null,
   ...(weekly?{subscriptionId:first.subscriptionId!,fullPlan,weeklyTest:options.weeklyTest}:{orderId:first.id}),payable,
   days:parts.map(r=>({id:r.id,orderNumber:r.orderNumber,scheduledFor:r.scheduledFor.toISOString(),items:r.items}))};
 });
}
