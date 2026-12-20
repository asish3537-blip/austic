"use client";
import {useId,useRef,useState,type ReactNode} from "react";
import {UiText,UiDate} from "./ui-language";
import { AppIcon } from "./app-icon";

type Row={id:string;status:string;title:string;time:string;detail?:string;notice?:string;action:ReactNode};
export function OrderStrip({rows,children,panel,floating=false}:{rows:Row[];children?:ReactNode;panel?:ReactNode;floating?:boolean}){
 const [open,toggle]=useState(false);
 const paneId=useId();
 const trigger=useRef<HTMLButtonElement>(null);
 const first=rows[0];
 if(!first)return null;
 const list=rows.map((row,i)=><div key={row.id} className="strip-row">
   <span>{i+1}</span><div><strong>{row.title}</strong><small><UiText text={row.status}/> · <UiDate value={row.time}/></small>{row.detail&&<small>{row.detail}</small>}{row.notice&&<small className="order-float-notice"><UiText text={row.notice}/></small>}</div>{row.action}
 </div>);
 if(floating){
   function close(){toggle(false);trigger.current?.focus();}
   return <aside className="order-float" onKeyDown={e=>{if(e.key==="Escape")close()}}>
     <button className="order-float-launcher" ref={trigger} type="button" aria-expanded={open} aria-controls={paneId} onClick={()=>toggle(!open)}>
       <AppIcon name="orders"/><span><UiText text="Orders"/></span><b>{rows.length}</b>
     </button>
     <section className="order-float-panel" id={paneId} hidden={!open} aria-labelledby={paneId+"-heading"}>
       <header><h2 id={paneId+"-heading"}><UiText text="Active orders"/></h2><button type="button" onClick={close}><UiText text="Close"/></button></header>
       <div className="order-float-list" onClick={e=>{if((e.target as Element).closest("a, .strip-link"))toggle(false)}}>
         {(panel||children)&&<div className="order-float-toolbar">{children}{panel}</div>}{list}
       </div>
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
