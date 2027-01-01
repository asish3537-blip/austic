import {isCashOrder} from "./cod";

export function tomorrowWindow(now:Date,days=1){
 const india=new Date(now.getTime()+19800000);
 india.setUTCHours(0,0,0,0);
 const gte=new Date(india.getTime()+86400000-19800000);
 return {gte,lt:new Date(gte.getTime()+days*86400000)};
}

type Row={paymentStatus:string;policySnapshot:unknown;scheduledFor:Date;
 items:{mealName:string;quantity:number}[]};

// Each existing order is one fulfilment record. Do not collapse separate
// households into a single trip just because their delivery times match.
export function requestedTrips(requests:{summary:unknown}[],owner:string,now:Date,days=1){
 const {gte,lt}=tomorrowWindow(now,days);
 const result:Row[]=[];
 for(const {summary} of requests){
  if(!summary||typeof summary!=="object"||!("trips" in summary)||!Array.isArray(summary.trips))continue;
  for(const trip of summary.trips){
   if(trip?.owner!==owner||!Array.isArray(trip.meals))continue;
   const scheduledFor=new Date(trip.slot);
   if(!(scheduledFor>=gte&&scheduledFor<lt))continue;
   const items=trip.meals.flatMap((label:unknown)=>{
    const match=typeof label==="string"&&label.match(/^([1-5]) × ([\s\S]+)$/);
    return match?[{quantity:Number(match[1]),mealName:match[2]}]:[];
   });
   if(items.length)result.push({scheduledFor,items,paymentStatus:"PENDING",policySnapshot:{}});
  }
 }
 return result;
}
export function tomorrowDemand(rows:Row[]){
 const meals=new Map<string,{slot:string;name:string;paid:number;pending:number}>();
 const onDelivery=new Map<string,{slot:string;name:string;portions:number}>();
 let confirmedTrips=0,confirmedPortions=0;
 let paid=0,pending=0,paidDeliveries=0,pendingDeliveries=0;
 for(const row of rows){
  const captured=row.paymentStatus==="CAPTURED";
  if(row.paymentStatus==="PENDING"&&isCashOrder(row.policySnapshot)&&row.policySnapshot&&typeof row.policySnapshot==="object"&&"qrOnly" in row.policySnapshot&&row.policySnapshot.qrOnly===true){
   confirmedTrips++;
   const slot=new Date(row.scheduledFor.getTime()+19800000).toISOString().slice(11,16);
   for(const item of row.items){
    const key=JSON.stringify([slot,item.mealName]);
    const dish=onDelivery.get(key)??{slot,name:item.mealName,portions:0};
    dish.portions+=item.quantity;confirmedPortions+=item.quantity;onDelivery.set(key,dish);
   }
   continue;
  }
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
 return {confirmedTrips,confirmedPortions,onDelivery:[...onDelivery.values()].sort((a,b)=>a.slot.localeCompare(b.slot)),paid,pending,paidDeliveries,pendingDeliveries,meals:[...meals.values()].sort((a,b)=>a.slot.localeCompare(b.slot)||a.name.localeCompare(b.name))};
}

// Aggregate portions across all active records, independently of the paginated work queue.
export const PLANNING_DAYS=7;
export function upcomingDemand(rows:Row[],now:Date){
 const {gte,lt}=tomorrowWindow(now,PLANNING_DAYS);
 const groups=new Map<string,Row[]>();
 for(const row of rows){
  if(!(row.scheduledFor>=gte&&row.scheduledFor<lt))continue;
  const date=new Date(row.scheduledFor.getTime()+19800000).toISOString().slice(0,10);
  const group=groups.get(date)??[];
  group.push(row);groups.set(date,group);
 }
 return Array.from({length:PLANNING_DAYS},(_,i)=>{
  const date=new Date(gte.getTime()+19800000+i*86400000).toISOString().slice(0,10);
  return {date,...tomorrowDemand(groups.get(date)??[])};
 });
}
export function demandTotal(d:Pick<ReturnType<typeof tomorrowDemand>,"paid"|"pending"|"confirmedPortions">){
 return d.paid+d.pending+d.confirmedPortions;
}
