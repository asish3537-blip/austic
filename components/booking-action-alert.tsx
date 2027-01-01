"use client";
import {usePathname} from "next/navigation";
import {useCallback,useEffect,useRef,useState} from "react";
import {useBookingMode} from "./meal-booking-mode";
import {useIncomingRefresh} from "./delivery-chime";
import {useUiLanguage} from "./ui-language";
import type {ActiveWork} from "@/lib/active-work";
import {ActionRequestQueue,type ActionRequest} from "./action-request-queue";

type Booking={id:string;status:string;accepted:boolean;summary:{mode:string;due:number;trips:{meals:string[]}[]}};
export function BookingActionAlert({role}:{role:string}){
 const {t,language}=useUiLanguage();
 const enabled=useBookingMode(),path=usePathname(),[rows,setRows]=useState<Booking[]>([]);
 const [work,setWork]=useState<ActiveWork[]>([]);
 const customer=role==="CUSTOMER";
 const previousWork=useRef<Map<string,ActiveWork>|null>(null);
 const [statusAlerts,setStatusAlerts]=useState<ActionRequest[]>([]);

 const active=enabled&&(role==="CUSTOMER"&&!path.startsWith("/customer/cart")||role==="MOTHER"&&!path.startsWith("/mother/dashboard"));
 const kitchen=role==="MOTHER",rider=role==="DELIVERY_AGENT";
 const workActive=customer||kitchen&&!path.startsWith("/mother/dashboard")||rider&&!path.startsWith("/delivery/dashboard");
 const refresh=useCallback(async()=>{
  if(active){try{const r=await fetch("/api/meal-bookings",{cache:"no-store"});if(!r.ok){setRows([]);}else{const d=await r.json();setRows(d.requests??[]);}}catch{setRows([]);}}
  if(workActive){try{const r=await fetch("/api/notifications?ordersOnly=1"+(rider?"&includeOffers=1":""),{cache:"no-store"});const d=await r.json();if(r.ok){
    const items:ActiveWork[]=d.activeWork??[];
    setWork(items);
    if(customer){
     const prior=previousWork.current;
     if(prior){
      const newlyPaid=items.filter(item=>item.paymentStatus==="CAPTURED"&&prior.get(item.id)?.paymentStatus==="PENDING");
      const tracking=items.filter(item=>item.status==="OUT_FOR_DELIVERY"&&prior.has(item.id)&&prior.get(item.id)?.status!=="OUT_FOR_DELIVERY");
      const updates:ActionRequest[]=[
       ...(newlyPaid.length?[{id:"paid:"+newlyPaid.map(item=>item.id).sort().join("+"),title:"Payment confirmed",detail:newlyPaid.length===1?newlyPaid[0].title:newlyPaid.length+" "+(language==="hi"?"भोजन":language==="or"?"ଭୋଜନ":"meals"),icon:"pay" as const,actions:[{label:"View orders",href:newlyPaid.length===1?newlyPaid[0].href:"/customer/orders",primary:true}]}]:[]),
       ...tracking.map(item=>({id:"tracking:"+item.id,title:"Courier is on the way",detail:item.title,icon:"route" as const,actions:[{label:"Track delivery",href:item.href,primary:true}]}))
      ];
      const activeIds=new Set(items.filter(item=>item.status==="OUT_FOR_DELIVERY").map(item=>"tracking:"+item.id));
      setStatusAlerts(old=>[...old.filter(item=>!item.id.startsWith("tracking:")||activeIds.has(item.id)),...updates].slice(-12));
     }
     previousWork.current=new Map(items.map(item=>[item.id,item]));
    }
   }}catch{setWork([]);}}
 },[active,workActive,rider,customer,language]);
 useEffect(()=>{const timer=window.setTimeout(()=>{setRows([]);setWork([]);if(active||workActive)void refresh();},0);return()=>window.clearTimeout(timer);},[active,workActive,refresh]);
 useIncomingRefresh(refresh,active||workActive);
 if(!active&&!workActive)return null;
 const paymentActions=customer?Array.from(new Map(work.flatMap(item=>item.paymentReview?[[item.paymentReview.id,item] as const]:[])).values()).map(item=>({id:"payment:"+item.paymentReview!.id,title:"Payment pending",icon:"pay" as const,detail:item.paymentReview!.id===item.id?item.title:t("Your meal plan has a pending payment."),actions:[{label:"Review payment",primary:true,href:item.paymentReview!.href}]})):[];
 const otherActions=workActive?work.flatMap(item=>kitchen&&item.kitchenAction?[{id:"kitchen:"+item.id+":"+item.status,title:item.kitchenAction,detail:item.detail??item.title,actions:[{label:"Review order",primary:true,href:"/mother/dashboard#order-"+item.id}]}]:rider&&["VIEW_OFFER","VIEW_SCHEDULE"].includes(item.action??"")?[{id:"rider-offer:"+item.id,title:"New delivery request",icon:"jobs" as const,detail:item.detail??item.title,actions:[{label:"Review request",primary:true,href:item.href}]}]:[]):[];
 return <ActionRequestQueue popupOnly items={[...paymentActions,...otherActions,...statusAlerts,...(active?rows:[]).filter(r=>kitchen?r.status==="REQUESTED"&&!r.accepted:r.status==="ACCEPTED").map(r=>({id:"booking:"+r.id+":"+r.status,title:kitchen?"Meal request":r.summary.mode==="delivery"?"Confirm order":"Payment requested",detail:r.summary.trips.flatMap(t=>t.meals).join(", "),meta:kitchen?undefined:"₹"+(r.summary.due/100).toFixed(2),actions:[{label:kitchen?"Review request":"Review order",primary:true,href:kitchen?"/mother/dashboard#meal-review":"/customer/cart#meal-review"}]}))]}/>;
}
