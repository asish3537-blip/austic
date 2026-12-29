"use client";
import {useEffect} from "react";
export function DailyCoinReward({identity}:{identity:string}){
 useEffect(()=>{
  let active=true,claimed="",pending=false;
  const claim=async()=>{
   if(!active||pending||document.visibilityState!=="visible")return;
   const day=new Date(Date.now()+330*60_000).toISOString().slice(0,10);
   if(claimed===day)return;
   pending=true;
   try{
    const result=await fetch("/api/rewards",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"daily"}),cache:"no-store"});
    if(result.ok){claimed=day;if(active)window.dispatchEvent(new Event("paustik-wallet-updated"));}
   }catch{}finally{pending=false}
  };
  void claim();window.addEventListener("focus",claim);document.addEventListener("visibilitychange",claim);
  const timer=window.setInterval(claim,60_000);
  return()=>{active=false;window.clearInterval(timer);window.removeEventListener("focus",claim);document.removeEventListener("visibilitychange",claim)};
 },[identity]);
 return null;
}
