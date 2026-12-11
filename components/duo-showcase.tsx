"use client";
import {AsapWordmark} from "@/components/asap-delivery-brand";
import {PwaInstallButton} from "@/components/pwa-runtime";
import {useRef,useState} from "react";
import {AppIcon} from "@/components/app-icon";

import {UiText,useUiLanguage} from "@/components/ui-language";
import Image from "next/image";
import Link from "next/link";
const features: ReadonlyArray<{icon: Parameters<typeof AppIcon>[0]["name"]; title:string; href:string; poster:string; video?:string; body:string}> = [
 {icon:"menu",title:"Meal subscriptions",href:"/customer/dashboard?mode=subscription",poster:"/assets/home-meal-plans-v2.webp",video:"meal-plans",body:"Choose your Mother Kitchen and plan 3–7 meal days."},
 {icon:"meal",title:"One-time meals",href:"/customer/dashboard?mode=once",poster:"/assets/home-one-day-v2.webp",video:"order-a-meal",body:"Choose a freshly prepared meal for one day. No subscription needed."},
 {icon:"people",title:"Mother Kitchens",href:"/#role-mother",poster:"/assets/home-find-meal-v2.webp",video:"mother-kitchens",body:"Publish menus, set portions and preparation times, receive orders and hand packed food to a delivery partner."},
 {icon:"shop",title:"Homemade products",href:"/customer/marketplace",poster:"/assets/home-homemade-v2.webp",video:"homemade-foods",body:"Discover sattu, sweets and pickles from nearby Mother Kitchens."},
 {icon:"jobs",title:"Delivery partners",href:"/delivery-guide",poster:"/assets/paustik-local-delivery-poster-v1.png",video:"delivery-partners",body:"Deliver locally when you are available. Partner approval and service-area coverage are required; available jobs vary."},
 {icon:"route",title:"Orders & tracking",href:"/sign-in",poster:"/assets/paustik-kitchen-poster-v2.webp",video:"orders-and-tracking",body:"Sign in as a customer, Mother Kitchen or delivery partner to open your own orders and updates."},
 {icon:"route",title:"ASAP Delivery",href:"/asap",poster:"/assets/paustik-local-delivery-poster-v1.png",body:"Order meals in Paustik and track delivery after an ASAP rider accepts your pickup."},
];
export function AppFeatureShowcase(){
 const [selected,setSelected]=useState<number|null>(null);
 const menuScreen=useRef<HTMLDivElement>(null),detailScreen=useRef<HTMLDivElement>(null);
 const {t,language}=useUiLanguage();
 const feature=selected===null?null:features[selected];
 function show(index:number|null){setSelected(index);if(window.matchMedia("(max-width:720px)").matches)requestAnimationFrame(()=>{(index===null?menuScreen:detailScreen).current?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});});}
 return <section className="app-feature-showcase eh-container duo-showcase" aria-labelledby="duo-showcase-title">
  <div className="duo-device"><div className="duo-device-status" aria-hidden="true"><span>9:41</span><i/><span>● ● ● ▰</span></div><div className="duo-screens">
   <div className="duo-menu-screen" ref={menuScreen}><h2 id="duo-showcase-title">{language==="hi"?"पौष्टिक ऐप में आपके लिए क्या है?":language==="or"?"ପୌଷ୍ଟିକ୍ ଆପ୍‌ରେ କ’ଣ ଅଛି?":"What’s waiting for you on the Paustik app?"}</h2><p className="duo-intro"><UiText text="Everyday meals, occasional cravings and homemade favourites, all close to home."/></p><p className="duo-menu-hint"><UiText text="Tap a feature to explore"/></p>
    <div className="duo-app-grid" role="group" aria-label={t("Choose a feature")}>{features.map((item,index)=><button type="button" key={item.title} aria-pressed={selected===index} aria-controls="duo-preview-content" onClick={()=>show(index)}><span className="duo-app-icon" aria-hidden="true"><AppIcon name={item.icon}/></span><strong>{item.href==="/asap"?<AsapWordmark/>:<UiText text={item.title}/>}</strong><span className="duo-choice-arrow" aria-hidden="true">→</span></button>)}</div><small><UiText text="Illustrative app preview"/></small>
   </div><div className="duo-fold" aria-hidden="true"/>
   <div className="duo-detail-screen" id="duo-preview-content" ref={detailScreen}><header><button type="button" className="duo-home-control" onClick={()=>show(null)} aria-label={t("Preview home")}><span aria-hidden="true">⌂</span><UiText text="Home"/></button><span><UiText text="Discover Paustik"/></span><span className="duo-screen-dot" aria-hidden="true"/></header>
    <div className="duo-preview-transition" key={selected??"home"} aria-live="polite" aria-atomic="true">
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
       <Image src={feature?.poster??"/assets/home-find-meal-v2.webp"} alt={feature ? "" : t("Home-style meal inspiration")} fill sizes="(max-width:720px) 90vw, 500px"/>
      </div>
     )}
     <h3>{feature?.href==="/asap"?<AsapWordmark/>:<UiText text={feature?.title??"Find your next meal"}/>}</h3><p><UiText text={feature?.body??"Choose your kitchen."}/></p><Link className="button" href={feature?.href??"/browse"}><UiText text={selected===4?"Explore local delivery":selected===2?"For Mother Kitchens":selected===5?"Sign in":feature?.href==="/asap"?"Explore ASAP Delivery":"Open in Paustik"}/><span aria-hidden="true">→</span></Link><small><UiText text="Preview only. Continue in the app to see current availability."/></small>
    </div><div className="duo-home-indicator" aria-hidden="true"/>
   </div>
  </div></div>
 <div className="duo-download"><PwaInstallButton/></div>
 </section>;
}


