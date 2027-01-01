"use client";
import {useRef,useState} from "react";
import {useUiLanguage} from "./ui-language";
import {incomeMoney} from "@/lib/earnings-estimates";

export function OrderSwipe({total,discount=0,due,label="Swipe to order",confirmLabel="Confirm order",disabled=false,busy=false,onConfirm}:{total:number;discount?:number;due?:number;label?:string;confirmLabel?:string;disabled?:boolean;busy?:boolean;onConfirm:()=>void}){
 const {t}=useUiLanguage(),track=useRef<HTMLDivElement>(null);
 const drag=useRef<{id:number;x:number;distance:number}|null>(null);
 const [progress,setProgress]=useState(0);
 const fired=useRef(false);
 const unavailable=disabled||busy||!Number.isFinite(total)||total<0;
 function reset(){drag.current=null;setProgress(0);}
 function activate(){if(unavailable||fired.current)return;fired.current=true;try{onConfirm();}finally{queueMicrotask(()=>{fired.current=false;});}}
 return <div className="pk-order-swipe">
  <div className="pk-order-bill"><span>{t("Total bill")}</span><strong>{incomeMoney(total)}</strong>{discount>0&&<small>{t("You save")} {incomeMoney(discount)}</small>}{due!==undefined&&due!==total&&<small>{t("Amount due")} {incomeMoney(due)}</small>}</div>
  <div ref={track} className="pk-order-swipe-track" aria-hidden="true" data-disabled={unavailable} style={{"--swipe-progress":progress} as React.CSSProperties}
   onPointerDown={e=>{if(unavailable||e.button!==0||!e.isPrimary||!track.current||e.clientX-track.current.getBoundingClientRect().left>72)return;const distance=Math.max(1,track.current.clientWidth-64);drag.current={id:e.pointerId,x:e.clientX,distance};e.currentTarget.setPointerCapture(e.pointerId);}}
   onPointerMove={e=>{const d=drag.current;if(d?.id===e.pointerId)setProgress(Math.max(0,Math.min(1,(e.clientX-d.x)/d.distance)));}}
   onPointerUp={e=>{const d=drag.current;const complete=d?.id===e.pointerId&&(e.clientX-d.x)/d.distance>=.85;reset();if(complete)activate();}}
   onPointerCancel={reset} onLostPointerCapture={reset}><span className="pk-swipe-thumb">››</span><strong>{t(busy?"Saving…":label)}</strong></div>
  <button type="button" className="button pk-order-confirm" disabled={unavailable} onClick={activate}>{t(busy?"Saving…":confirmLabel)} →</button>
 </div>;
}
