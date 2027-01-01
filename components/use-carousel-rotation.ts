"use client";
import {useEffect,type RefObject} from "react";

import {useReducedWorkspaceMotion} from "./workspace-motion";

export const CAROUSEL_ROTATION_MS=3000;
export function nextCarouselSlide(index:number,count:number){return count>0?(index+1)%count:0;}

/** Never rotate a hidden carousel, an interacting user, or a reduced-motion session. */
export function useCarouselRotation(root:RefObject<HTMLElement|null>,current:number,count:number,advance:(index:number,wrap:boolean)=>void){
 const paused=useReducedWorkspaceMotion();
 useEffect(()=>{
  const element=root.current;
  if(!element||count<2||paused)return;
  const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
  let timer:ReturnType<typeof setTimeout>|undefined,visible=false,pointer=false,focused=false;
  const stop=()=>{if(timer)clearTimeout(timer);timer=undefined;};
  const start=()=>{
    stop();if(!visible||document.hidden||motion.matches||pointer||focused)return;
    timer=setTimeout(()=>{const index=nextCarouselSlide(current,count);advance(index,index===0);},CAROUSEL_ROTATION_MS);
  };
  const enter=(e:PointerEvent)=>{if(e.pointerType==="mouse"){pointer=true;stop();}};
  const leave=()=>{pointer=false;start();};
  const down=()=>{pointer=true;stop();};
  const up=(e:PointerEvent)=>{if(e.pointerType!=="mouse"||!element.matches(":hover")){pointer=false;start();}};
  const focus=()=>{focused=Boolean(element.querySelector(":focus-visible"));if(focused)stop();else start();};
  const blur=(e:FocusEvent)=>{if(!element.contains(e.relatedTarget as Node|null)){focused=false;start();}};
  const observer=new IntersectionObserver(entries=>{visible=entries.some(entry=>entry.isIntersecting);start();},{threshold:.25});
  pointer=window.matchMedia("(hover: hover)").matches&&element.matches(":hover");focused=Boolean(element.querySelector(":focus-visible"));
  observer.observe(element);element.addEventListener("pointerenter",enter);element.addEventListener("pointerleave",leave);element.addEventListener("pointerdown",down);window.addEventListener("pointerup",up);window.addEventListener("pointercancel",leave);
  element.addEventListener("focusin",focus);element.addEventListener("focusout",blur);
  document.addEventListener("visibilitychange",start);motion.addEventListener("change",start);
  return()=>{stop();observer.disconnect();element.removeEventListener("pointerenter",enter);element.removeEventListener("pointerleave",leave);element.removeEventListener("pointerdown",down);window.removeEventListener("pointerup",up);window.removeEventListener("pointercancel",leave);element.removeEventListener("focusin",focus);element.removeEventListener("focusout",blur);document.removeEventListener("visibilitychange",start);motion.removeEventListener("change",start);};
 },[root,current,count,paused,advance]);

}
