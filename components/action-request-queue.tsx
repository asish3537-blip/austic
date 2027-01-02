"use client";
import {useEffect,useRef,useState} from "react";
import {UiText,useUiLanguage} from "./ui-language";
import Link from "next/link";
import {SlideAction} from "./slide-action";
import {dismissPaymentReminder,paymentReminderDismissed} from "@/lib/payment-reminder-dismissal";
import {AppIcon} from "./app-icon";
import {ReminderStrip} from "./reminder-strip";
import type {AppIcon as IconName} from "@/lib/app-navigation";

export type RequestAction={label:string;run?:()=>void;href?:string;primary?:boolean;disabled?:boolean;close?:boolean};
export type ActionRequest={id:string;title:string;detail:string;meta?:string;payment?:{amount:string;status?:string};icon?:IconName;actions:RequestAction[]};
const seen=new Set<string>();
/** The server remains responsible for eligibility, authorization and every transition. */
export function ActionRequestQueue({items,title="Action required",busy=false,error="",popupOnly=false,reminder=false}:{items:ActionRequest[];title?:string;busy?:boolean;error?:string;popupOnly?:boolean;reminder?:boolean}){
 const {t}=useUiLanguage(), dialog=useRef<HTMLDialogElement>(null);
 const [selected,setSelected]=useState<string|null>(null);
 const current=items.find(item=>item.id===selected);
 const signature=items.map(item=>item.id).join("|");
 useEffect(()=>{
  if(!items.length)return;
  const offer=()=>{
   if(document.hidden||document.querySelector("dialog[open],.pk-payment-launch"))return;
   const next=items.find(item=>{if(seen.has(item.id))return false;try{return !paymentReminderDismissed(localStorage,item.id);}catch{return true;}});if(!next)return;
   setSelected(next.id);
  };
  offer();document.addEventListener("visibilitychange",offer);
  const timer=setInterval(offer,1000);
  return()=>{clearInterval(timer);document.removeEventListener("visibilitychange",offer);};
 // IDs encode the actionable state, not a mutable amount or description.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[signature]);
 const currentId=current?.id;
 useEffect(()=>{
  const node=dialog.current;
  if(currentId&&node&&!node.open){
   if(!document.querySelector("dialog[open],.pk-payment-launch")){node.showModal();seen.add(currentId);node.querySelector<HTMLElement>("h2")?.focus({preventScroll:true});}
   else{const timer=window.setTimeout(()=>setSelected(null),0);return()=>window.clearTimeout(timer);}
  }
  if(!currentId&&node?.open)node.close();
 },[currentId]);
 const dismiss=()=>{if(currentId){try{dismissPaymentReminder(localStorage,currentId);}catch{/* Browser may disable storage. */}}setSelected(null);};
 function actions(item:ActionRequest){
  const simple=item.actions.every(a=>!a.run);
  return <div className="pk-action-buttons" data-paired={simple&&item.actions.length<=2?"true":undefined} key={item.id}>{simple&&item.actions.length===1&&<button className="button button-quiet" type="button" disabled={busy} onClick={dismiss}>{t("Not now")}</button>}{item.actions.map(a=>a.run?<SlideAction key={a.label} label={a.label} reverse={!a.primary} disabled={busy||a.disabled} onConfirm={()=>{if(a.close)dismiss();a.run?.();}}/>:a.href?<Link key={a.label} className={a.primary?"button":"button button-quiet"} href={a.href} onClick={dismiss}>{t(a.label)}{a.primary&&<span aria-hidden="true">&rarr;</span>}</Link>:<button key={a.label} type="button" className={a.primary?"button":"button button-quiet"} disabled={busy||a.disabled} onClick={()=>{if(a.close)dismiss();}}>{t(a.label)}</button>)}</div>;
 }
 const reminders=reminder?items.filter(item=>!item.id.startsWith("paid:")&&!item.id.startsWith("tracking:")):[];
 const nextReminder=reminders[0];
 const reminderTitle=nextReminder?.id.startsWith("payment:")?t("Payment reminder"):nextReminder?t(nextReminder.title):"";
 return <>
 {nextReminder&&<div className="pk-reminder-wrap"><ReminderStrip label={reminderTitle+" · "+nextReminder.detail+(nextReminder.meta?" · "+nextReminder.meta:"")} onOpen={()=>setSelected(nextReminder.id)}>{reminderTitle} · {nextReminder.detail}{nextReminder.meta&&<> · {nextReminder.meta}</>}{reminders.length>1&&<> · +{reminders.length-1}</>}</ReminderStrip></div>}
 {!popupOnly&&!!items.length&&<section className="pk-action-queue" aria-label={t(title)}>
  <header><h2><UiText text={title}/> <span>{items.length}</span></h2></header>
  <ol>{items.map((item,i)=><li key={item.id}><button className="pk-action-row" type="button" onClick={()=>{setSelected(item.id)}}><span className="pk-action-number">{i+1}</span><span><strong>{t(item.title)}</strong><small>{item.detail}</small></span><span className="pk-action-open" aria-hidden="true">›</span></button></li>)}</ol>
 </section>}
 <dialog ref={dialog} className="pk-action-dialog" aria-label={t(current?.title??title)} onCancel={e=>{e.preventDefault();if(!busy)dismiss();}} onClose={dismiss}>
 {current&&<><div className="pk-action-dialog-head"><span className="pk-action-icon"><AppIcon name={current.icon??"bell"}/></span><h2 tabIndex={-1}>{t(current.title)}</h2><button aria-label={t("Close")} type="button" disabled={busy} onClick={dismiss}>×</button></div>
 <p className="pk-action-detail">{current.detail}</p>{current.meta&&<small>{current.meta}</small>}{current.payment&&<div className="pk-action-payment"><small>{t("Total payment")}</small><strong>{current.payment.amount}</strong>{current.payment.status&&<small>{t(current.payment.status)}</small>}</div>}{error&&<p role="alert">{t(error)}</p>}{actions(current)}
 </>}
 </dialog></>;
}
