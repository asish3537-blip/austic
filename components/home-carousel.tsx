"use client";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {useUiLanguage} from "./ui-language";

/** Native horizontal movement remains available with touch, trackpad and keyboard. */
export function HomeCarousel({id,title,children,count,empty,meal=false,headingClass="",subtitle,action,hideHeading=false,hideArrows=false}:{id:string;title:string;children:ReactNode;count:number;empty?:ReactNode;meal?:boolean;headingClass?:string;subtitle?:string;action?:ReactNode;hideHeading?:boolean;hideArrows?:boolean}){
 const {t}=useUiLanguage();
 const rail=useRef<HTMLDivElement>(null);
 const [edges,setEdges]=useState({previous:false,next:count>1});
 useEffect(()=>{
  const el=rail.current;if(!el)return;
  const sync=()=>{const previous=el.scrollLeft>2,next=el.scrollLeft+el.clientWidth<el.scrollWidth-2;setEdges(old=>old.previous===previous&&old.next===next?old:{previous,next});};
  const observer=new ResizeObserver(sync);observer.observe(el);
  const mutation=new MutationObserver(sync);mutation.observe(el,{childList:true});
  el.addEventListener("scroll",sync,{passive:true});sync();
  return()=>{observer.disconnect();mutation.disconnect();el.removeEventListener("scroll",sync);};
 },[count]);
 const move=(direction:number)=>{
  const el=rail.current;if(!el)return;
  const first=el.firstElementChild;const step=first instanceof HTMLElement?first.getBoundingClientRect().width+parseFloat(getComputedStyle(el).columnGap||"0"):el.clientWidth;
  el.scrollBy({left:direction*Math.max(step,1),behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
 };
 return <div className={"pk-home-carousel"+(meal?" pk-meal-carousel":"")}>
  <div className={"menu-first-heading pk-shelf-heading "+(hideHeading?"visually-hidden ":"")+headingClass}>
   <div className="pk-shelf-title"><h2 id={id+"-title"}>{t(title)}</h2>{subtitle&&<p>{t(subtitle)}</p>}</div>
   <div className="pk-shelf-actions">{action}

   </div>
  </div>
  {count>0?<div className="pk-shelf-track"><div ref={rail} id={id} data-card-count={count} className={meal?"paustik-menu-card-grid pk-shelf-rail":"menu-pantry-rail pk-shelf-rail"} role="region" aria-labelledby={id+"-title"} tabIndex={0} onKeyDown={e=>{if(e.target!==e.currentTarget)return;if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();move(e.key==="ArrowLeft"?-1:1);}}}>{children}</div>
    {count>1&&!hideArrows&&<div className="pk-shelf-arrows" role="group" aria-label={t(title)}>
     <button type="button" aria-controls={id} aria-label={t("Previous items")+" · "+t(title)} disabled={!edges.previous} onClick={()=>move(-1)}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m14 6-6 6 6 6" strokeLinecap="round" strokeLinejoin="round"/></svg></button>
     <button type="button" aria-controls={id} aria-label={t("Next items")+" · "+t(title)} disabled={!edges.next} onClick={()=>move(1)}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m10 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round"/></svg></button>
    </div>}
  </div>:empty}
 </div>;
}
