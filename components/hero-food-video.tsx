"use client";
import Image from "next/image";
import {createPortal} from "react-dom";
import {useEffect,useRef,useState} from "react";
import {UiText,useUiLanguage} from "@/components/ui-language";
import {HERO_VIDEOS,SCHOOL_HERO_VIDEOS,nextHeroVideo} from "@/lib/hero-videos";

export function HeroFoodVideo({service="food",clips:customClips,showControl=true,controlTargetId}:{controlTargetId?:string;service?:"food"|"school";clips?:readonly string[];showControl?:boolean}){
 const clips=customClips??(service==="school"?SCHOOL_HERO_VIDEOS:HERO_VIDEOS);
 const poster=service==="school"?"/assets/scoofoo-school-poster-v2.webp":"/assets/odia-thali.webp";
 const {t}=useUiLanguage();
 const video=useRef<HTMLVideoElement>(null),failedClips=useRef(new Set<number>());
 const [motion,setMotion]=useState(false),[playing,setPlaying]=useState(false),[failed,setFailed]=useState(false);
 const [controlTarget,setControlTarget]=useState<HTMLElement|null>(null);
 useEffect(()=>{if(!controlTargetId)return;let observer:MutationObserver|undefined;const find=()=>{const target=document.getElementById(controlTargetId);if(target){setControlTarget(target);observer?.disconnect();return true;}return false;};const frame=requestAnimationFrame(()=>{if(!find()){observer=new MutationObserver(find);observer.observe(document.body,{childList:true,subtree:true});}});return()=>{cancelAnimationFrame(frame);observer?.disconnect();};},[controlTargetId]);
 const [index,setIndex]=useState(0),[userPaused,setUserPaused]=useState(false);
 useEffect(()=>{
  const preference=window.matchMedia("(prefers-reduced-motion: reduce)");
  const connection=(navigator as Navigator&{connection?:EventTarget&{saveData?:boolean;effectiveType?:string}}).connection;
  const update = () => {
   const onSlowConnection = ["slow-2g", "2g"].includes(connection?.effectiveType ?? "");
   setMotion(!preference.matches && !connection?.saveData && !onSlowConnection);
  };
  update();preference.addEventListener("change",update);
  connection?.addEventListener("change", update);
  return () => {
   preference.removeEventListener("change", update);
   connection?.removeEventListener("change", update);
  };
 },[]);
 useEffect(()=>{
  const visible=()=>{const element=video.current;if(!element)return;if(document.hidden)element.pause();else if(motion&&!userPaused)void element.play().catch(()=>setPlaying(false));};
  document.addEventListener("visibilitychange",visible);
  return()=>document.removeEventListener("visibilitychange",visible);
 },[motion,userPaused,index]);
 function advance(broken=false){
  if(broken)failedClips.current.add(index);
  const next=nextHeroVideo(index,failedClips.current,clips.length);
  setPlaying(false);
  if(next===null)setFailed(true);
  else if(next===index){const element=video.current;if(element){element.currentTime=0;void element.play().catch(()=>setPlaying(false));}}
  else setIndex(next);
 }
 function toggle(){const element=video.current;if(!element)return;if(element.paused){setUserPaused(false);void element.play().catch(()=>setPlaying(false));}else{setUserPaused(true);element.pause();}}
 return <>
  <div className="hero-food-backdrop" aria-hidden="true">
   <Image src={poster} alt="" fill priority sizes="100vw"/>
   {motion&&!failed&&<video key={clips[index]} ref={video} src={clips[index]} className={playing&&!userPaused?"is-playing":""} autoPlay={!userPaused} muted playsInline loop={clips.length===1} preload="auto" poster={poster} onPlaying={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onWaiting={()=>setPlaying(false)} onEnded={()=>advance()} onError={()=>advance(true)}/>}
  </div>
  {controlTargetId&&controlTarget&&motion&&!failed&&createPortal(<button className="pk-background-control" type="button" title={t(playing?"Pause background":"Play background")} aria-label={t(playing?"Pause background":"Play background")} aria-pressed={playing} onClick={toggle}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">{playing?<><rect x="7" y="5" width="4" height="14" rx="1"/><rect x="13" y="5" width="4" height="14" rx="1"/></>:<path d="M8 5.5v13l11-6.5z"/>}</svg><span className="visually-hidden"><UiText text={playing?"Pause background":"Play background"}/></span></button>,controlTarget)}
  {showControl&&!controlTargetId&&motion&&!failed&&<button className="hero-video-toggle" type="button" onClick={toggle} aria-pressed={playing} title={t(playing?"Pause background":"Play background")}><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">{playing?<><rect x="7" y="5" width="4" height="14" rx="1"/><rect x="13" y="5" width="4" height="14" rx="1"/></>:<path d="M8 5.5v13l11-6.5z"/>}</svg><span className="visually-hidden"><UiText text={playing?"Pause background":"Play background"}/></span></button>}
 </>;
}
