import { MEAL_DELIVERY_REMINDER_MINUTES } from "./service-windows";

type Job={orderId:string;deliveryStatus:string;orderStatus:string;isUpcoming?:boolean;scheduledFor:string};
export function nextOffer<T extends Job>(offers:T[],current:T|null,requested:T|undefined,seen:Set<string>,online:boolean,open:boolean){
 if(!online)return null;
 const ready=(job:T)=>open && !job.isUpcoming && job.orderStatus==="READY_FOR_PICKUP";
 const existing=offers.find(job=>job.orderId===current?.orderId);
 const firstReady=offers.find(ready);
 if(requested && ready(requested))return requested;
 if(existing && ready(existing))return existing;
 return firstReady ?? requested ?? existing ?? offers.find(job=>!seen.has(job.orderId)) ?? null;
}

export function dueSoon<T extends Job>(jobs:T[],now:number){
 return jobs.filter(j=>["PLANNED","ACCEPTED","GOING_TO_PICKUP","PICKED_UP","OUT_FOR_DELIVERY"].includes(j.deliveryStatus)
    && Date.parse(j.scheduledFor)>now && Date.parse(j.scheduledFor)<=now+MEAL_DELIVERY_REMINDER_MINUTES*60000)
  .sort((a,b)=>Date.parse(a.scheduledFor)-Date.parse(b.scheduledFor));
}
