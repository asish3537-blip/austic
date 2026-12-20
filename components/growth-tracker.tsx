"use client";

import {useEffect} from "react";
import {usePathname} from "next/navigation";
import {growthChannel, type GrowthChannel} from "@/lib/growth-metrics";

const publicEntries = new Set(["/","/browse","/install","/asap","/mother-guide","/delivery-guide","/partners","/join/mother","/join/delivery"]);
const sessionKey="paustik-growth-visit";
const sourceKey="paustik-growth-source";
type EventName="visit"|"download_click"|"pwa_install";

export function GrowthTracker() {
  const pathname=usePathname();
  useEffect(()=>{
    if(navigator.doNotTrack==="1" || (navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl) return;
    let storage:Storage;
    try {storage=sessionStorage; storage.getItem(sessionKey)} catch {return}
    const send=(event:EventName,channel:GrowthChannel)=>{
      void fetch("/api/growth-events",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({event,channel}),keepalive:true}).catch(()=>{});
    };
    const page = new URL(location.href);
    const channel = (storage.getItem(sourceKey) as GrowthChannel | null) ?? growthChannel(page, document.referrer);
    if(publicEntries.has(pathname)&&!storage.getItem(sessionKey)){
      storage.setItem(sessionKey,"1");
      storage.setItem(sourceKey,channel);
      send("visit",channel);
    }
    const download=(event:MouseEvent)=>{
      const link=event.target instanceof Element?event.target.closest("a[href]"):null;
      if (!(link instanceof HTMLAnchorElement) || link.origin!==location.origin || !/^\/downloads\/[^/]+\.apk$/i.test(link.pathname)) return;
      send("download_click",channel);
    };
    const install=()=>send("pwa_install",channel);
    document.addEventListener("click",download,{capture:true});
    window.addEventListener("appinstalled",install);
    return ()=>{
      document.removeEventListener("click",download,{capture:true});
      window.removeEventListener("appinstalled",install);
    };
  },[pathname]);
  return null;
}
