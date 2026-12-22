"use client";

import { useEffect,useRef,type ReactNode } from "react";
import { UiDate,UiText } from "@/components/ui-language";

export function CustomerOrderDateGroup({date,count,mealSummary,initialOpen=false,children}:{date:string;count:number;mealSummary:string;initialOpen?:boolean;children:ReactNode}){
  const group=useRef<HTMLDetailsElement>(null);
  useEffect(()=>{
    function revealTarget(){
      const hash=window.location.hash;
      if(!hash.startsWith("#order-")||hash==="#order-history")return;
      const target=document.getElementById(hash.slice(1));
      if(!target||!group.current?.contains(target))return;
      // Order tracking and payment links must still work if the containing day
      // (or the history archive) was collapsed.
      for(let node:HTMLElement|null=target.parentElement;node;node=node.parentElement){
        if(node instanceof HTMLDetailsElement)node.open=true;
      }
      requestAnimationFrame(()=>target.scrollIntoView({block:"start",behavior:"instant"}));
    }
    revealTarget();
    window.addEventListener("hashchange",revealTarget);
    window.addEventListener("popstate",revealTarget);
    return()=>{window.removeEventListener("hashchange",revealTarget);window.removeEventListener("popstate",revealTarget);};
  },[]);
  return <details ref={group} className="customer-order-date-group" open={initialOpen||undefined}>
    <summary className="customer-order-date-summary">
      <span className="customer-date-label"><UiDate value={date+"T00:00:00+05:30"} dateOnly/></span>
      <span className="customer-date-meals">{mealSummary||<UiText text={count===1?"1 order":"{count} orders"} values={{count}}/>}</span>
      <span className="customer-date-chevron" aria-hidden="true">›</span>
    </summary>
    {children}
  </details>;
}
