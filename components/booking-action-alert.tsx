"use client";
import {usePathname} from "next/navigation";
import {useCallback,useEffect,useState} from "react";
import {useBookingMode} from "./meal-booking-mode";
import {useIncomingRefresh} from "./delivery-chime";
import {ActionRequestQueue} from "./action-request-queue";

type Booking={id:string;status:string;accepted:boolean;summary:{mode:string;due:number;trips:{meals:string[]}[]}};
export function BookingActionAlert({role}:{role:string}){
 const enabled=useBookingMode(),path=usePathname(),[rows,setRows]=useState<Booking[]>([]);
 const active=enabled&&(role==="CUSTOMER"&&!path.startsWith("/customer/cart")||role==="MOTHER"&&!path.startsWith("/mother/dashboard"));
 const refresh=useCallback(async()=>{
  if(!active)return;
  try{const r=await fetch("/api/meal-bookings",{cache:"no-store"});if(!r.ok){setRows([]);return;}const d=await r.json();setRows(d.requests??[]);}catch{setRows([]);}
 },[active]);
 useEffect(()=>{setRows([]);if(active)void refresh();},[active,refresh]);
 useIncomingRefresh(refresh,active);
 if(!active)return null;
 const kitchen=role==="MOTHER";
 return <ActionRequestQueue popupOnly items={rows.filter(r=>kitchen?r.status==="REQUESTED"&&!r.accepted:r.status==="ACCEPTED").map(r=>({id:"booking:"+r.id+":"+r.status,title:kitchen?"Meal request":r.summary.mode==="delivery"?"Confirm order":"Payment requested",detail:r.summary.trips.flatMap(t=>t.meals).join(", "),meta:kitchen?undefined:"₹"+(r.summary.due/100).toFixed(2),actions:[{label:kitchen?"Review request":"Review order",primary:true,href:kitchen?"/mother/dashboard#meal-review":"/customer/cart#meal-review"}]}))}/>;
}
