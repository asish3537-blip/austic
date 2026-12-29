"use client";

import { useEffect, useState } from "react";
import { useUiLanguage } from "./ui-language";
import { scrollDestination } from "@/lib/scroll-destination";

export function GoToTop({revealOnScroll=false}:{revealOnScroll?:boolean}={}) {
  const { t } = useUiLanguage();
  const [destination,setDestination]=useState<"top"|"bottom"|null>(null);
  const [hasScrolled,setHasScrolled]=useState(false);
  useEffect(()=>{
    const update=()=>{setDestination(scrollDestination(window.scrollY,document.documentElement.scrollHeight,window.innerHeight));if(window.scrollY>12)setHasScrolled(true);};
    const observer=new ResizeObserver(update);
    observer.observe(document.body);
    update();
    window.addEventListener("scroll",update,{passive:true});
    window.addEventListener("resize",update);
    return ()=>{observer.disconnect();window.removeEventListener("scroll",update);window.removeEventListener("resize",update);};
  },[]);
  if(revealOnScroll&&(!hasScrolled||!destination))return null;
  const top=destination==="top",label=t(top?"Go to the top":"Go to the bottom");
  return <button type="button" className="go-to-top" aria-label={label} title={label} disabled={!destination}
    onClick={()=>{
      if(!destination)return;
      window.scrollTo({top:top?0:document.documentElement.scrollHeight,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
    }}><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d={top?"M12 20V4m-7 7 7-7 7 7":"M12 4v16m-7-7 7 7 7-7"}/></svg></button>;
}
