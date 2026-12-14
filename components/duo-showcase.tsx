"use client";
import {AndroidApkDownload} from "@/components/android-apk-download";
import {AsapWordmark} from "@/components/asap-delivery-brand";
import {PwaInstallButton} from "@/components/pwa-runtime";
import {useRef,useState} from "react";
import {AppIcon} from "@/components/app-icon";

import {UiText,useUiLanguage} from "@/components/ui-language";
import Image from "next/image";
import Link from "next/link";
const features: ReadonlyArray<{icon: Parameters<typeof AppIcon>[0]["name"] | "direction" | "mother"; action?:string; title:string; href:string; poster:string; video?:string; body:string}> = [
 {icon:"menu",title:"Meal subscriptions",href:"/customer/dashboard?mode=subscription",poster:"/assets/home-meal-plans-v2.webp",video:"meal-plans",body:"Choose your Mother Kitchen and plan 3–7 meal days."},
 {icon:"meal",title:"One-time meals",href:"/customer/dashboard?mode=once",poster:"/assets/home-one-day-v2.webp",video:"order-a-meal",body:"Choose a freshly prepared meal for one day. No subscription needed."},
 {icon:"people",title:"Mother Kitchens",href:"/browse",action:"Browse meals",poster:"/assets/home-find-meal-v2.webp",body:"Choose your kitchen."},
 {icon:"shop",title:"Homemade products",href:"/customer/marketplace",poster:"/assets/home-homemade-v2.webp",video:"homemade-foods",body:"Discover sattu, sweets and pickles from nearby Mother Kitchens."},
 {icon:"jobs",title:"Local delivery",href:"/delivery-guide#local-delivery",action:"How local delivery works",poster:"/assets/paustik-local-delivery-poster-v1.png",body:"Choose a delivery time that fits your day"},
 {icon:"orders",title:"Orders & tracking",href:"/customer/orders",action:"Track meal orders",poster:"/assets/paustik-kitchen-poster-v2.webp",video:"orders-and-tracking",body:"Follow meal pickup and drop-off in Paustik."},
 {icon:"direction",title:"ASAP Delivery",href:"/asap",action:"Explore ASAP Delivery",poster:"/assets/paustik-local-delivery-poster-v1.png",body:"Send a tiffin or small product"},
 {icon:"mother",title:"Start a Mother Kitchen",href:"/mother-guide",action:"Start a Mother Kitchen",poster:"/assets/paustik-kitchen-poster-v2.webp",video:"mother-kitchens",body:"Share your menu, set portions and preparation times, then prepare orders for your neighbourhood."},
 {icon:"school",title:"ScooFoo",href:"/scoofoo",action:"Explore ScooFoo",poster:"/assets/scoofoo-school-poster-v2.webp",body:"Pack at home. Follow pickup and school reception handover."},
];
export function AppFeatureShowcase(){
 const [selected,setSelected]=useState<number|null>(null);
 const menuScreen=useRef<HTMLDivElement>(null),detailScreen=useRef<HTMLDivElement>(null);
 const {t,language}=useUiLanguage();
 const download=selected===features.length;
 const feature=selected===null||download?null:features[selected];
 function show(index:number|null){setSelected(index);if(window.matchMedia("(max-width:720px)").matches)requestAnimationFrame(()=>{(index===null?menuScreen:detailScreen).current?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});});}
 return <section className="app-feature-showcase eh-container duo-showcase" aria-labelledby="duo-showcase-title">
  <div className="duo-device"><div className="duo-device-status" aria-hidden="true"><span>11:11</span><i/><span>● ● ● ▰</span></div><div className="duo-screens">
   <div className="duo-menu-screen" ref={menuScreen}><h2 id="duo-showcase-title"><UiText text="Discover Paustik"/></h2>
    <div className="duo-app-grid" role="group" aria-label={t("Choose a feature")}>{features.map((item,index)=><button type="button" id={item.href==="/mother-guide"?"role-mother":undefined} key={item.title} aria-pressed={selected===index} aria-controls="duo-preview-content" onClick={()=>show(index)}><span className="duo-app-icon" aria-hidden="true">{item.icon==="direction"
      ? <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M3 10 21 3l-7 18-3-8Z"/></svg>
      : item.icon==="mother"
        ? <Image className="mother-thumb" src={item.poster} width={38} height={38} alt=""/>
        : <AppIcon name={item.icon}/>}</span><strong>{item.href==="/asap"?<AsapWordmark/>:<UiText text={item.title}/>}</strong><span className="duo-choice-arrow" aria-hidden="true">→</span></button>)}</div>
    <button id="download" className="duo-install-tab" type="button" onClick={()=>show(features.length)} aria-pressed={download} aria-controls="duo-preview-content"><UiText text="Get the app"/> ↓</button>
   </div><div className="duo-fold" aria-hidden="true"/>
   <div className="duo-detail-screen" id="duo-preview-content" ref={detailScreen}><header><button type="button" className="duo-home-control" onClick={()=>show(null)} aria-label={t("Preview home")}><span aria-hidden="true">⌂</span><UiText text="Home"/></button><span><UiText text="Discover Paustik"/></span><span className="duo-screen-dot" aria-hidden="true"/></header>
    <div className="duo-preview-transition" key={selected??"home"} aria-live="polite" aria-atomic="true">
     {download?<div className="install-pane">
       <Image src="/assets/app-install-qr.png" width={122} height={122} alt="paustik.in/install"/>
       <h3><UiText text="Get the app"/></h3>
       <PwaInstallButton/><AndroidApkDownload/>
       <Link href="/install"><UiText text="Open"/> →</Link>
     </div>:<>
     {feature?.video ? (
      <video
       key={language}
       className="duo-preview-video"
       src={`/media/feature-previews/${feature.video}-${language}.mp4`}
       poster={feature.poster}
       aria-label={t(feature.title)}
       controls
       playsInline
       preload="none"
      />
     ) : (
      <div className="duo-preview-photo">
       <Image src={feature?.poster??"/assets/odia-thali.webp"} alt={feature ? "" : t("Home-style meal inspiration")} fill sizes="(max-width:720px) 90vw, 500px"/>
      </div>
     )}
     <h3>{feature?.href==="/asap"?<AsapWordmark/>:<UiText text={feature?.title??"Find your next meal"}/>}</h3><p><UiText text={feature?.body??"Choose your kitchen."}/></p><Link className="button" href={feature?.href??"/browse"}><UiText text={feature?.action??"Open in Paustik"}/><span aria-hidden="true">→</span></Link><small><UiText text="Preview only. Continue in the app to see current availability."/></small>
    </>}
    </div><div className="duo-home-indicator" aria-hidden="true"/>
   </div>
  </div></div>

 </section>;
}


