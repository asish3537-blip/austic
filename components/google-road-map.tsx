"use client";
import {useEffect,useRef,useState} from "react";
import {UiText,useUiLanguage} from "./ui-language";
import {type MapPoint} from "@/lib/google-maps";
import {roadRouteRequest,roadRouteEstimate,routeEstimateFresh,ROAD_ROUTE_REFRESH_MS,ROAD_ROUTE_STALE_MS} from "@/lib/road-route-estimate";

// Minimal documented Maps JavaScript API interfaces; no browser API key is sent to our server.
type LatLng={lat:number;lng:number};
type GoogleMap={fitBounds:(bounds:unknown,padding:number)=>void};
type Marker={setPosition:(point:LatLng)=>void;setMap:(map:GoogleMap|null)=>void};
type Polyline={setMap:(map:GoogleMap|null)=>void};
type GoogleMaps={Map:new(element:HTMLElement,options:object)=>GoogleMap;Marker:new(options:object)=>Marker;LatLngBounds:new()=>{extend:(point:unknown)=>void};importLibrary:(name:string)=>Promise<unknown>};
type Route={durationMillis?:number;distanceMeters?:number;path?:unknown[];createPolylines:()=>Polyline[]};
type RoutesLibrary={Route:{computeRoutes:(request:NonNullable<ReturnType<typeof roadRouteRequest>>)=>Promise<{routes?:Route[];fallbackInfo?:unknown}>}};
type GoogleWindow=Window&{google?:{maps?:GoogleMaps};paustikGoogleMapsReady?:()=>void};
let loader:Promise<GoogleMaps>|null=null;
function within<T>(promise:Promise<T>,ms=20_000):Promise<T>{
 return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error("Maps request timed out")),ms);promise.then(value=>{clearTimeout(timer);resolve(value);},error=>{clearTimeout(timer);reject(error);});});
}
function loadMaps(key:string):Promise<GoogleMaps>{
 const w=window as GoogleWindow;
 if(w.google?.maps?.importLibrary)return Promise.resolve(w.google.maps);
 if(loader)return loader;
 loader=new Promise((resolve,reject)=>{
  const script=document.createElement("script");
  let finished=false;
  const finish=(error?:Error)=>{
   if(finished)return;finished=true;clearTimeout(timeout);delete w.paustikGoogleMapsReady;
   if(error||!w.google?.maps?.importLibrary){script.remove();loader=null;reject(error??new Error("Google Maps unavailable"));}
   else resolve(w.google.maps);
  };
  const timeout=setTimeout(()=>finish(new Error("Google Maps timed out")),15_000);
  w.paustikGoogleMapsReady=()=>finish();
  script.async=true;script.referrerPolicy="strict-origin-when-cross-origin";
  script.src="https://maps.googleapis.com/maps/api/js?"+new URLSearchParams({key,v:"weekly",loading:"async",callback:"paustikGoogleMapsReady"});
  script.onerror=()=>finish(new Error("Google Maps unavailable"));
  document.head.append(script);
 });
 return loader;
}

export function GoogleRoadMap({rider,destination,apiKey,destinationLabel}:{rider:MapPoint;destination:MapPoint;apiKey:string;destinationLabel:string}){
 const {locale,t}=useUiLanguage();
 const host=useRef<HTMLDivElement>(null);
 const points=useRef({rider,destination});
 const marker=useRef<Marker|null>(null);
 const [estimate,setEstimate]=useState<ReturnType<typeof roadRouteEstimate>>(null);
 const [state,setState]=useState<"loading"|"ready"|"unavailable">("loading");
 const [visible,setVisible]=useState(true);
 const [clock,setClock]=useState(0);
 useEffect(()=>{points.current={rider,destination};marker.current?.setPosition({lat:rider.latitude,lng:rider.longitude});},[rider,destination]);
 useEffect(()=>{
  let disposed=false,pending=false,googleMap:GoogleMap|null=null,destinationMarker:Marker|null=null,lines:Polyline[]=[],refreshTimer:ReturnType<typeof setTimeout>|undefined,expiryTimer:ReturnType<typeof setTimeout>|undefined;
  let lastRequest=0;
  const clearLines=()=>{if(expiryTimer)clearTimeout(expiryTimer);expiryTimer=undefined;lines.forEach(line=>line.setMap(null));lines=[];};
  const stop=()=>{if(refreshTimer)clearTimeout(refreshTimer);refreshTimer=undefined;};
  const visibility=()=>{const showing=!document.hidden;setVisible(showing);if(!showing){stop();clearLines();setEstimate(null);}else if(!pending){void refresh();}};
  async function refresh(){
   if(disposed||document.hidden||pending)return;
   if(lastRequest&&Date.now()-lastRequest<ROAD_ROUTE_REFRESH_MS){
    stop();refreshTimer=setTimeout(()=>void refresh(),ROAD_ROUTE_REFRESH_MS-(Date.now()-lastRequest));return;
   }
   const req=roadRouteRequest(points.current.rider,points.current.destination);
   if(!req||!host.current)return;
   pending=true;lastRequest=Date.now();
   try{
    const maps=await loadMaps(apiKey);
    const library=await within(maps.importLibrary("routes")) as RoutesLibrary;
    if(disposed||document.hidden||!host.current)return;
    if(!googleMap){
     googleMap=new maps.Map(host.current,{center:req.origin,zoom:14,mapTypeControl:false,streetViewControl:false,fullscreenControl:false,gestureHandling:"cooperative",clickableIcons:false});
     marker.current=new maps.Marker({map:googleMap,position:req.origin,title:"Rider",label:"R"});
     destinationMarker=new maps.Marker({map:googleMap,position:req.destination,title:destinationLabel,label:"D"});
    }
    const currentReq=roadRouteRequest(points.current.rider,points.current.destination);
    if(!currentReq)return;
    const result=await within(library.Route.computeRoutes(currentReq));
    if(disposed||document.hidden)return;
    const route=result.routes?.[0],next=route&&roadRouteEstimate(route);
    if(!route||!next||!route.path?.length||result.fallbackInfo){clearLines();setEstimate(null);setState("unavailable");return;}
    clearLines();lines=route.createPolylines();lines.forEach(line=>line.setMap(googleMap));
    marker.current?.setPosition({lat:points.current.rider.latitude,lng:points.current.rider.longitude});
    const bounds=new maps.LatLngBounds();route.path.forEach(point=>bounds.extend(point));bounds.extend(req.destination);bounds.extend({lat:points.current.rider.latitude,lng:points.current.rider.longitude});googleMap.fitBounds(bounds,48);
    setClock(Date.now());setEstimate(next);setState("ready");
    expiryTimer=setTimeout(()=>{clearLines();if(!disposed)setEstimate(null);},ROAD_ROUTE_STALE_MS);
   }catch{if(!disposed&&!document.hidden){clearLines();setEstimate(null);setState("unavailable");}}
   finally{pending=false;if(!disposed&&!document.hidden){stop();refreshTimer=setTimeout(()=>void refresh(),ROAD_ROUTE_REFRESH_MS);}}
  }
  document.addEventListener("visibilitychange",visibility);
  void refresh();
  const tick=setInterval(()=>setClock(Date.now()),5_000);
  return()=>{disposed=true;stop();clearInterval(tick);clearLines();marker.current?.setMap(null);marker.current=null;destinationMarker?.setMap(null);document.removeEventListener("visibilitychange",visibility);};
 },[apiKey,destinationLabel]);
 // A failed or stale provider response is not an ETA. GPS visibility remains governed by the authenticated route.
 const fresh=visible&&estimate&&routeEstimateFresh(estimate.computedAt,clock)?estimate:null;
 useEffect(()=>{
  if(!estimate)return;
  const timer=setTimeout(()=>setEstimate(prev=>prev===estimate?null:prev),Math.max(0,estimate.computedAt+ROAD_ROUTE_STALE_MS-Date.now()));
  return()=>clearTimeout(timer);
 },[estimate]);
 const arrival=fresh?new Intl.DateTimeFormat(locale,{timeStyle:"short",timeZone:"Asia/Kolkata"}).format(new Date(fresh.arrivalAt)):null;
 return <section className="google-road-map" aria-label={t("Road arrival time")}>
   <div className="road-eta-card" role="status">{fresh?<><strong><UiText text="About {count} min" values={{count:fresh.minutes}}/></strong><span><UiText text="Estimated arrival"/> {arrival} IST · {fresh.distanceKm} km</span><small><UiText text="Traffic-based driving estimate, not a guaranteed arrival time."/> · <UiText text="Updated"/> {new Intl.DateTimeFormat(locale,{timeStyle:"short",timeZone:"Asia/Kolkata"}).format(new Date(fresh.computedAt))}</small></>:<><strong><UiText text={state==="loading"?"Calculating road route…":"Road arrival estimate unavailable"}/></strong><small><UiText text="Live GPS and order status remain available."/></small></>}</div>
   <div className="google-road-map-canvas" ref={host} role="region" aria-label={t("Google Maps road route and estimated travel time")}/>
   {state==="unavailable"&&<p><UiText text="Road routing is temporarily unavailable. Switch to live pins or open Google Maps."/></p>}
 </section>;
}
