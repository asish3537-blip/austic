"use client";
import {useEffect,useRef,useState} from "react";
import {OrderBadge} from "./order-browse";
import {UiText,UiDate} from "./ui-language";
import type {PaymentFilter} from "@/lib/order-view";

export type WorkView="active"|"DELIVERED"|"CANCELLED";
type Row={orderNumber:string;status:string;scheduledFor:string;deliveredAt?:string|null;kitchen?:string;paymentStatus?:string;items:{quantity:number;mealName:string}[]};
type Result={rows:Row[];more:boolean};
type Props={role:"MOTHER"|"DELIVERY_AGENT";view:WorkView;change:(v:WorkView)=>void;paid:PaymentFilter;onPaid:(paid:PaymentFilter)=>void};

export function PartnerOrderBrowser({role,view,change,paid,onPaid}:Props){
 const [page,setPage]=useState(1);
 const [version,retry]=useState(0);
 const [result,setResult]=useState<Result|null>(null);
 const [failed,setFailed]=useState(false);
 const top=useRef<HTMLDivElement>(null);
 const history=view!=="active";
 useEffect(()=>{
  if(view==="active"){setPage(1);setResult(null);setFailed(false);return;}
  const controller=new AbortController();
  setResult(null);setFailed(false);
  void fetch("/api/partner/order-history?role="+role+"&status="+view+"&page="+page,
    {signal:controller.signal,cache:"no-store"}).then(async response=>{
     if(!response.ok)throw new Error();
     const data:Result=await response.json();
     if(!controller.signal.aborted)setResult(data);
    }).catch(()=>{if(!controller.signal.aborted)setFailed(true);});
  return ()=>controller.abort();
 },[role,view,page,version]);
 function go(n:number){
  setPage(n);setResult(null);
  top.current?.scrollIntoView({block:"start"});
 }
 return <div ref={top} className="pk-order-browser" style={{scrollMarginTop:88}}>
  <div className="pk-order-tabs" role="group" aria-label="Order status">
   {(["active","DELIVERED","CANCELLED"] as const).map(v=><button type="button" key={v} aria-pressed={view===v}
    onClick={()=>{if(view===v)return;setPage(1);setResult(null);setFailed(false);onPaid("all");change(v);}}>
    <UiText text={v==="active"?(role==="MOTHER"?"Active":"Assigned"):v==="DELIVERED"?"Delivered":"Cancelled"}/>
   </button>)}
  </div>
  {!history?<div className="pk-order-tabs pk-order-options" role="group" aria-label="Payment status">
   {(["all","paid","unpaid"] as const).map(v=><button type="button" key={v} aria-pressed={paid===v} onClick={()=>onPaid(v)}>
    <UiText text={v==="all"?"All":v==="paid"?"Paid":"Unpaid"}/>
   </button>)}
  </div>:<div className="pk-partner-records" aria-live="polite">
   {failed?<div role="alert"><UiText text="Orders could not load."/> <button type="button" onClick={()=>retry(n=>n+1)}><UiText text="Retry"/></button></div>:
    !result?<span role="status"><UiText text="Loading…"/></span>:<>
     {result.rows.length===0&&<span><UiText text="No matching orders"/></span>}
     {result.rows.map(row=><article key={row.orderNumber} className="pk-order-tile" data-tone={row.status==="DELIVERED"?"green":"red"}>
      <div className="pk-order-line"><OrderBadge status={row.status}/>{row.paymentStatus&&row.status==="DELIVERED"&&<OrderBadge payment status={row.paymentStatus}/>}</div>
      <strong>{row.items.map(i=>i.mealName+" ×"+i.quantity).join(" · ")}</strong>
      {row.kitchen&&<span>{row.kitchen}</span>}
      <small><UiText text={row.status==="DELIVERED"&&row.deliveredAt?"Delivered":"Scheduled delivery"}/> · <UiDate value={row.deliveredAt||row.scheduledFor}/> IST</small>
      <small>{row.orderNumber}</small>
     </article>)}
     {(page>1||result.more)&&<div className="pk-order-pager">
      <button type="button" disabled={page<=1} onClick={()=>go(page-1)}><UiText text="← Newer orders"/></button>
      <span><UiText text="Page"/> {page}</span>
      <button type="button" disabled={!result.more} onClick={()=>go(page+1)}><UiText text="Older orders →"/></button>
     </div>}
    </>}
  </div>}
 </div>;
}
