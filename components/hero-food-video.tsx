"use client";
import Image from "next/image";
import {useEffect,useRef,useState} from "react";
import {useReducedWorkspaceMotion} from "./workspace-motion";
import {HERO_VIDEOS,SCHOOL_HERO_VIDEOS,nextHeroVideo} from "@/lib/hero-videos";

export function HeroFoodVideo({service="food",clips:customClips}:{service?:"food"|"school";clips?:readonly string[]}){
 const clips=customClips??(service==="school"?SCHOOL_HERO_VIDEOS:HERO_VIDEOS);
 const poster=service==="school"?"/assets/scoofoo-school-poster-v2.webp":"/assets/odia-thali.webp";
 const reduced=useReducedWorkspaceMotion();
 const video=useRef<HTMLVideoElement>(null),failedClips=useRef(new Set<number>());
 const [motion,setMotion]=useState(false),[playing,setPlaying]=useState(false),[failed,setFailed]=useState(false);
 const [index,setIndex]=useState(0);
 useEffect(()=>{
  const preference=window.matchMedia("(prefers-reduced-motion: reduce)");
  const connection=(navigator as Navigator&{connection?:EventTarget&{saveData?:boolean;effectiveType?:string}}).connection;
  const update = () => {
   const onSlowConnection = ["slow-2g", "2g"].includes(connection?.effectiveType ?? "");
   const allowed=!reduced && !preference.matches && !connection?.saveData && !onSlowConnection;
   setMotion(allowed);if(!allowed)setPlaying(false);
  };
  update();preference.addEventListener("change",update);
  connection?.addEventListener("change", update);
  return () => {
   preference.removeEventListener("change", update);
   connection?.removeEventListener("change", update);
  };
 },[reduced]);
 useEffect(()=>{
  const visible=()=>{const element=video.current;if(!element)return;if(document.hidden)element.pause();else if(motion&&!reduced)void element.play().catch(()=>setPlaying(false));};
  document.addEventListener("visibilitychange",visible);
  return()=>document.removeEventListener("visibilitychange",visible);
 },[motion,reduced,index]);
 function advance(broken=false){
  if(broken)failedClips.current.add(index);
  const next=nextHeroVideo(index,failedClips.current,clips.length);
  setPlaying(false);
  if(next===null)setFailed(true);
  else if(next===index){const element=video.current;if(element){element.currentTime=0;void element.play().catch(()=>setPlaying(false));}}
  else setIndex(next);
 }
 return <>
  <div className="hero-food-backdrop" aria-hidden="true">
   <Image src={poster} alt="" fill priority sizes="100vw"/>
   {motion&&!reduced&&!failed&&<video key={clips[index]} ref={video} src={clips[index]} className={playing?"is-playing":""} autoPlay muted playsInline loop={clips.length===1} preload="auto" poster={poster} onPlaying={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onWaiting={()=>setPlaying(false)} onEnded={()=>advance()} onError={()=>advance(true)}/>}
  </div>
 </>;
}
