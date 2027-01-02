"use client";
import {usePathname} from "next/navigation";
import {useCallback,useEffect,useRef,useState} from "react";
import {MealRequests} from "./meal-requests";
import {useCustomerCart} from "./customer-cart-provider";
import {useBookingMode,usePaymentLaunch} from "./meal-booking-mode";
import {useIncomingRefresh} from "./delivery-chime";
import {useUiLanguage} from "./ui-language";
import type {ActiveWork} from "@/lib/active-work";
import {ActionRequestQueue,type ActionRequest} from "./action-request-queue";


export function BookingActionAlert({role}:{role:string}){
 const {language}=useUiLanguage();
 const enabled=useBookingMode(),path=usePathname();
 const cart=useCustomerCart(),launch=usePaymentLaunch();
 const [work,setWork]=useState<ActiveWork[]>([]);
 const customer=role==="CUSTOMER";
 const previousWork=useRef<Map<string,ActiveWork>|null>(null);
 const [statusAlerts,setStatusAlerts]=useState<ActionRequest[]>([]);

 const active=enabled&&(role==="CUSTOMER"&&!path.startsWith("/customer/cart")||role==="MOTHER"&&!path.startsWith("/mother/dashboard"));
 const kitchen=role==="MOTHER",rider=role==="DELIVERY_AGENT";
 const workActive=customer||kitchen&&!path.startsWith("/mother/dashboard")||rider&&!path.startsWith("/delivery/dashboard");
 const refresh=useCallback(async()=>{

  if(workActive){try{const r=await fetch("/api/notifications?ordersOnly=1"+(rider?"&includeOffers=1":""),{cache:"no-store"});const d=await r.json();if(r.ok){
    const items:ActiveWork[]=d.activeWork??[];
    setWork(items);
    if(customer){
     const prior=previousWork.current;
     if(prior){
      const newlyPaid=items.filter(item=>item.paymentStatus==="CAPTURED"&&["PENDING","Pay on delivery (UPI)"].includes(prior.get(item.id)?.paymentStatus??""));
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
 },[workActive,rider,customer,language]);
 useEffect(()=>{const timer=window.setTimeout(()=>{setWork([]);if(workActive)void refresh();},0);return()=>window.clearTimeout(timer);},[active,workActive,refresh]);
 useIncomingRefresh(refresh,workActive);
 if(!active&&!workActive)return null;
 const paymentActions:ActionRequest[]=customer?Array.from(new Map(work.flatMap(item=>item.paymentReview?[[item.paymentReview.id,item] as const]:[])).values()).map(item=>{
  const review=item.paymentReview!;
  const group=cart?.pending.find(p=>(p.subscriptionId??p.orderId)===review.id&&p.payable);
  const due=group?.amountDue?Math.round(group.amountDue*100):0;
  const target=group?.subscriptionId?{subscriptionId:group.subscriptionId}:group?.orderId?{orderId:group.orderId}:null;
  const pay=target&&due>0&&!item.paymentDuePaise;
  return {id:"payment:"+review.id,title:"Payment pending",icon:"pay",detail:item.title,payment:due>0||item.paymentDuePaise?{amount:"₹"+((item.paymentDuePaise||due)/100).toFixed(2),status:"Unpaid"}:undefined,
   actions:pay?[{label:"Confirm payment",primary:true,close:true,run:()=>launch.start({...target!,expectedPaise:due})},{label:"Manage order",href:review.href}]:[{label:"Review payment",primary:true,href:review.href}]};
 }):[];
 const otherActions=workActive?work.flatMap(item=>kitchen&&item.kitchenAction?[{id:"kitchen:"+item.id+":"+item.status,title:item.kitchenAction,detail:item.detail??item.title,actions:[{label:"Open kitchen order",primary:true,href:"/mother/dashboard#order-"+item.id}]}]:rider&&["VIEW_OFFER","VIEW_SCHEDULE"].includes(item.action??"")?[{id:"rider-offer:"+item.id,title:"New delivery request",icon:"jobs" as const,detail:item.detail??item.title,actions:[{label:"Review request",primary:true,href:item.href}]}]:[]):[];
 return <>{active&&<MealRequests popupOnly kitchen={kitchen}/>}<ActionRequestQueue popupOnly reminder busy={launch.active} items={[...paymentActions,...otherActions,...statusAlerts]}/></>;
}
