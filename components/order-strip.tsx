"use client";
import {useState,type ReactNode} from "react";
import {UiText,UiDate} from "./ui-language";

type Row={id:string;status:string;title:string;time:string;detail?:string;action:ReactNode};
export function OrderStrip({rows,children,panel}:{rows:Row[];children?:ReactNode;panel?:ReactNode}){
 const [open,toggle]=useState(false);
 const first=rows[0];
 if(!first)return null;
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
     {panel}{rows.map((row,i)=><div key={row.id} className="strip-row">
       <span>{i+1}</span><div><strong>{row.title}</strong><small><UiText text={row.status}/> · <UiDate value={row.time}/></small>{row.detail&&<small>{row.detail}</small>}</div>{row.action}
     </div>)}
   </div>}
 </aside>;
}
