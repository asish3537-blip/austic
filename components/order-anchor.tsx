"use client";
import {useEffect} from "react";
export function OrderAnchor(){
 useEffect(()=>{
  const reveal=()=>{
   const id=window.location.hash.slice(1);
   if(!/^order-[0-9a-f-]{36}$/i.test(id))return;
   const row=document.getElementById(id);
   if(!row){window.location.replace("/order-updates/"+id.slice(6));return;}
   const detail=row.querySelector("details");
   if(detail)detail.open=true;
   requestAnimationFrame(()=>row.scrollIntoView({block:"start"}));
  };
  reveal();window.addEventListener("hashchange",reveal);
  return ()=>window.removeEventListener("hashchange",reveal);
 },[]);
 return null;
}
