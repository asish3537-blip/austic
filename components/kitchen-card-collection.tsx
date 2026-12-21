"use client";
import {useCallback,useEffect,useRef,useState,type ReactNode} from "react";
import {useOfferWords} from "./coupon-shelf";
import {UiText} from "./ui-language";

export type KitchenCardView="grid"|"slide";
export function KitchenViewSwitch({view,onChange}:{view:KitchenCardView;onChange:(view:KitchenCardView)=>void}) {
  const words=useOfferWords();
  return <div className="kitchen-compact-view-switch" role="group" aria-label={words("Kitchen view","रसोई दृश्य","ରୋଷେଇଘର ଦୃଶ୍ୟ")}>
    <button type="button" aria-pressed={view==="grid"} onClick={()=>onChange("grid")}><span aria-hidden="true">▦</span> <UiText text="Grid"/></button>
    <button type="button" aria-pressed={view==="slide"} onClick={()=>onChange("slide")}><span aria-hidden="true">↔</span> {words("Slide","स्लाइड","ସ୍ଲାଇଡ୍")}</button>
  </div>;
}

export function KitchenCardCollection({view,count,children}:{view:KitchenCardView;count:number;children:ReactNode}) {
  const words=useOfferWords();
  const track=useRef<HTMLDivElement>(null);
  const [position,setPosition]=useState({previous:false,next:false});
  const measure=useCallback(()=>{
    const el=track.current;
    if(!el)return;
    const previous=el.scrollLeft>2,next=el.scrollLeft+el.clientWidth<el.scrollWidth-2;
    setPosition(old=>old.previous===previous&&old.next===next?old:{previous,next});
  },[]);
  useEffect(()=>{
    const el=track.current;
    if(view!=="slide"||!el)return;
    const frame=requestAnimationFrame(measure);
    const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(measure):null;
    observer?.observe(el);
    return ()=>{cancelAnimationFrame(frame);observer?.disconnect();};
  },[view,count,measure]);
  function advance(direction:number){
    const el=track.current,card=el?.firstElementChild;
    if(!el||!card)return;
    const step=card.getBoundingClientRect().width+(parseFloat(getComputedStyle(el).columnGap)||0);
    el.scrollBy({left:direction*step,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  }
  return <div className="kitchen-card-collection">
    {view==="slide"&&count>1&&<div className="kitchen-slide-controls" role="group" aria-label={words("Slide kitchens","रसोई स्लाइड करें","ରୋଷେଇଘର ସ୍ଲାଇଡ୍")}>
      <button type="button" aria-label={words("Previous kitchen","पिछली रसोई","ପୂର୍ବ ରୋଷେଇଘର")} disabled={!position.previous} onClick={()=>advance(-1)}>‹</button>
      <button type="button" aria-label={words("Next kitchen","अगली रसोई","ପରବର୍ତ୍ତୀ ରୋଷେଇଘର")} disabled={!position.next} onClick={()=>advance(1)}>›</button>
    </div>}
    <div ref={track} className={"kitchen-result-grid kitchen-compact-collection kitchen-view-"+view} onScroll={view==="slide"?measure:undefined}>{children}</div>
  </div>;
}
