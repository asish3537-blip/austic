"use client";
import {useId,useRef,useState,type ReactNode} from "react";
import {UiText,UiDate,useUiLanguage} from "./ui-language";
import { AppIcon } from "./app-icon";

type Row={id:string;orderNumber:string;status:string;title:string;time:string;detail?:string;notice?:string;action:ReactNode};
export function OrderStrip({rows,children,panel,floating=false,olderOrdersHref}:{rows:Row[];children?:ReactNode;panel?:ReactNode;floating?:boolean;olderOrdersHref?:string}){
 const {t}=useUiLanguage();
 const [open,toggle]=useState(false);
 const paneId=useId();
 const trigger=useRef<HTMLButtonElement>(null);
 const first=rows[0];
 if(!first)return null;
 const displayed = floating ? rows.slice(0,2) : rows;
 const list=displayed.map(row=><div key={row.id} className="strip-row">
   <div className="strip-row-copy">
     <strong className="strip-order-number">{row.orderNumber}</strong>
     <small className="strip-order-status"><UiText text={row.status}/></small>
     <span>{row.title}</span>
     <small><UiDate value={row.time}/>{row.detail && <> · {row.detail}</>}</small>
     {row.notice && <small className="order-float-notice"><UiText text={row.notice}/></small>}
   </div>
   {row.action}
 </div>);
 if(floating){
   function close(){toggle(false);trigger.current?.focus();}
   return <aside className="order-float" onKeyDown={e=>{if(e.key==="Escape")close()}}>
     <button className="order-float-launcher" ref={trigger} type="button" aria-expanded={open} aria-controls={paneId} onClick={()=>toggle(!open)}>
       <AppIcon name="orders"/><span><UiText text="Orders"/></span><b>{rows.length}</b>
     </button>
     <section className="order-float-panel" id={paneId} hidden={!open} aria-labelledby={paneId+"-heading"}>
       <header><h2 id={paneId+"-heading"}><UiText text="Active orders"/></h2><button type="button" aria-label={t("Close")} onClick={close}><span aria-hidden="true">×</span></button></header>
       <div className="order-float-list" onClick={e=>{if((e.target as Element).closest("a, .strip-link"))toggle(false)}}>
         {(panel||children)&&<div className="order-float-toolbar">{children}{panel}</div>}{list}
       </div>
       {olderOrdersHref && <footer className="order-float-toolbar"><a className="strip-link" href={olderOrdersHref} onClick={()=>toggle(false)}><UiText text="Explore older orders"/> →</a></footer>}
     </section>
   </aside>;
 }
 return <aside className="live-strip" onKeyDown={e=>{if(e.key==="Escape")toggle(false)}}>
   <div className="strip-line">
     <button type="button" className="strip-trigger" aria-expanded={open} onClick={()=>toggle(!open)}>
       <b>{rows.length}</b>
       <span><strong><UiText text={first.status}/></strong><small><UiDate value={first.time}/> · {first.title}</small></span>
       <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg>
     </button>
     {children}
   </div>
   {open&&<div className="strip-content" onClick={e=>{if((e.target as Element).closest("a,button"))toggle(false)}}>
     {panel}{list}
   </div>}
 </aside>;
}
