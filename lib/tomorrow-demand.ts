import {isCashOrder} from "./cod";

export function tomorrowWindow(now:Date){
 const india=new Date(now.getTime()+19800000);
 india.setUTCHours(0,0,0,0);
 const gte=new Date(india.getTime()+86400000-19800000);
 return {gte,lt:new Date(gte.getTime()+86400000)};
}

type Row={paymentStatus:string;policySnapshot:unknown;scheduledFor:Date;
 items:{mealName:string;quantity:number}[]};

// Each existing order is one fulfilment record. Do not collapse separate
// households into a single trip just because their delivery times match.
export function tomorrowDemand(rows:Row[]){
 const meals=new Map<string,{slot:string;name:string;paid:number;pending:number}>();
 let paid=0,pending=0,paidDeliveries=0,pendingDeliveries=0;
 for(const row of rows){
  const captured=row.paymentStatus==="CAPTURED";
  if(!captured&&(isCashOrder(row.policySnapshot)||!["PENDING","AUTHORIZED"].includes(row.paymentStatus)))continue;
  if(captured)paidDeliveries++;else pendingDeliveries++;
  const slot=new Date(row.scheduledFor.getTime()+19800000).toISOString().slice(11,16);
  for(const item of row.items){
   const key=JSON.stringify([slot,item.mealName]);
   const dish=meals.get(key)??{slot,name:item.mealName,paid:0,pending:0};
   if(captured){paid+=item.quantity;dish.paid+=item.quantity;}
   else{pending+=item.quantity;dish.pending+=item.quantity;}
   meals.set(key,dish);
  }
 }
 return {paid,pending,paidDeliveries,pendingDeliveries,meals:[...meals.values()].sort((a,b)=>a.slot.localeCompare(b.slot)||a.name.localeCompare(b.name))};
}
