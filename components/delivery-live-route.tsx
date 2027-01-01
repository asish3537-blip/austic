"use client";

import { useEffect,useState } from "react";
import { LiveDeliveryMap } from "./live-delivery-map";
import { UiText } from "./ui-language";
import { googleDirectionsUrl,googleMapUrl } from "@/lib/google-maps";
import { LIVE_ROUTE_POLL_MS,LIVE_ROUTE_FRESH_MS } from "@/lib/live-delivery-privacy";

type Route = { rider:{latitude:number;longitude:number}; destination:{latitude:number;longitude:number}; updatedAt:string; distanceKm:number; nearby:boolean };
type State = {orderStatus:string;deliveryStatus:string|null;riderName:string|null;map:Route|null};
const terminal=["DELIVERED","CANCELLED","FAILED"];
const label=(s:string)=>s.toLowerCase().replaceAll("_"," ");

export function DeliveryLiveRoute({orderId,audience}:{orderId:string;audience:"MOTHER"|"CUSTOMER"}) {
  const [data,setData]=useState<State|null>(null);
  const [serverTime,setServerTime]=useState(0);
  const [failed,setFailed]=useState(false);
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    let disposed=false, controller:AbortController|null=null, timer:ReturnType<typeof setTimeout>|undefined;
    const stop=()=>{controller?.abort(); if(timer)clearTimeout(timer);};
    async function refresh() {
      if(disposed||document.visibilityState!=="visible")return;
      stop();
      const c=controller=new AbortController();
      let keepPolling=true,timedOut=false;
      const requestTimer=setTimeout(()=>{timedOut=true;c.abort();},10_000);
      try {
        const res=await fetch("/api/marketplace/live-route?orderId="+encodeURIComponent(orderId),{cache:"no-store",signal:c.signal});
        if(!res.ok)throw new Error();
        const info:State=await res.json();
        if(disposed||c.signal.aborted)return;
        setServerTime(Date.parse(res.headers.get("date")??"")||Date.now());setData(info); setFailed(false);
        keepPolling=!terminal.includes(info.orderStatus) && !(audience==="MOTHER"&&["PICKED_UP","OUT_FOR_DELIVERY","DELIVERED"].includes(info.deliveryStatus??""));
      }catch{if(!disposed&&(!c.signal.aborted||timedOut)){setFailed(true);setData(null);}}
      finally{clearTimeout(requestTimer);if(!disposed&&(!c.signal.aborted||timedOut)&&keepPolling&&document.visibilityState==="visible")timer=setTimeout(refresh,LIVE_ROUTE_POLL_MS);}
    }
    const visibility=()=>{stop();if(document.visibilityState==="visible"){setData(null);void refresh();}else setData(null);};
    void refresh(); document.addEventListener("visibilitychange",visibility);
    return()=>{disposed=true;stop();document.removeEventListener("visibilitychange",visibility);};
  },[orderId,audience,revision]);
  useEffect(()=>{
    if(!data?.map)return;
    const remaining=Date.parse(data.map.updatedAt)+LIVE_ROUTE_FRESH_MS-serverTime;
    const timer=setTimeout(()=>setData(prev=>prev===data?{...data,map:null}:prev),Math.max(0,Math.min(LIVE_ROUTE_FRESH_MS,remaining)));
    return ()=>clearTimeout(timer);
  },[data,serverTime]);
  const route=data?.map;
  const pin=route?googleMapUrl(route.rider):null;
  const directions=route?googleDirectionsUrl(route.destination,route.rider):null;
  return <section className="delivery-live-route" aria-label={audience==="MOTHER"?"Rider pickup route":"Live delivery route"}>
    <div className="workspace-record-head"><strong><UiText text={audience==="MOTHER"?"Rider approaching kitchen":"Live delivery route"}/></strong>{data?.deliveryStatus&&<span className="customer-status"><UiText text={label(data.deliveryStatus)}/></span>}</div>
    {data?.riderName&&<p><UiText text="Courier: {name}" values={{name:data.riderName}}/></p>}
    {failed?<p role="status"><UiText text="Live route unavailable. Order status remains available."/></p>:route?<><LiveDeliveryMap rider={route.rider} dropoff={route.destination} destinationLabel={audience==="MOTHER"?"Kitchen pickup":"Drop-off"}/>
    <p><strong><UiText text={route.nearby?"Courier is nearby":"Courier is on the way"}/></strong> · <UiText text="{count} km straight-line distance" values={{count:route.distanceKm}}/></p>
    <small><UiText text="The dotted line is a direction guide, not a road route."/></small>{!process.env.NEXT_PUBLIC_GOOGLE_MAPS_JS_API_KEY&&!process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_API_KEY&&<div className="live-route-eta"><strong><UiText text="Road arrival time"/></strong><p><UiText text="Open Google Maps for estimated road travel time. The live pins alone do not provide road ETA."/></p></div>}
    {pin&&<div><a className="button" href={pin} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"><UiText text="Rider"/> · Google Maps ↗</a><small><UiText text="Updated"/> <time dateTime={route.updatedAt}>{new Date(route.updatedAt).toLocaleTimeString("en-IN",{timeZone:"Asia/Kolkata"})} IST</time></small></div>}
    {directions&&<div><a className="button button-quiet" href={directions} target="_blank" rel="noopener noreferrer"><UiText text="Open road route and ETA in Google Maps"/></a><small><UiText text="Opening directions shares the rider and destination pins with Google Maps."/></small></div>}</>:<p role="status"><UiText text={data?(terminal.includes(data.orderStatus)||audience==="MOTHER"&&["PICKED_UP","OUT_FOR_DELIVERY"].includes(data.deliveryStatus??"")?"Tracking has ended.":audience==="MOTHER"?"Live location appears when your rider shares their pickup route.":"Live location appears when your rider shares their delivery route after pickup."):"Loading live delivery route…"}/></p>}
    <button type="button" className="button button-small" onClick={()=>setRevision(n=>n+1)}><UiText text="Refresh tracking"/></button>
  </section>;
}
export function PickupLiveRoute({orderId}:{orderId:string}){
  const [open,setOpen]=useState(true);
  return <details className="order-tracking" open={open} onToggle={event=>setOpen(event.currentTarget.open)}><summary><UiText text="Track rider to kitchen"/></summary>{open&&<DeliveryLiveRoute orderId={orderId} audience="MOTHER"/>}</details>;
}
