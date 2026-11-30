"use client";
import {useRef,useState} from "react";
import {AppIcon} from "@/components/app-icon";

import {UiText,useUiLanguage} from "@/components/ui-language";
import Image from "next/image";
import Link from "next/link";
const features=[
 {icon:"menu",title:"Meal subscriptions",href:"/customer/dashboard?mode=subscription",image:"/assets/home-meal-plans-v2.webp",body:"Choose your Mother Kitchen and plan 3–7 meal days."},
 {icon:"meal",title:"One-time meals",href:"/customer/dashboard?mode=once",image:"/assets/home-one-day-v2.webp",body:"Choose a freshly prepared meal for one day. No subscription needed."},
 {icon:"people",title:"Mother Kitchens",href:"/#role-mother",image:"/assets/home-find-meal-v2.webp",body:"Publish menus, set portions and preparation times, receive orders and hand packed food to a delivery partner."},
 {icon:"shop",title:"Homemade products",href:"/customer/marketplace",image:"/assets/home-homemade-v2.webp",body:"Discover sattu, sweets and pickles from nearby Mother Kitchens."},
 {icon:"jobs",title:"Delivery partners",href:"/delivery-guide",body:"Deliver locally when you are available. Partner approval and service-area coverage are required; available jobs vary."},
 {icon:"route",title:"Orders & tracking",href:"/sign-in",body:"Sign in as a customer, Mother Kitchen or delivery partner to open your own orders and updates."},
] as const;
export function AppFeatureShowcase(){
 const [selected,setSelected]=useState<number|null>(null);
 const menuScreen=useRef<HTMLDivElement>(null),detailScreen=useRef<HTMLDivElement>(null);
 const {t,language}=useUiLanguage();
 const feature=selected===null?null:features[selected];
 const image=feature&&"image" in feature?feature.image:feature?null:"/assets/home-find-meal-v2.webp";
 function show(index:number|null){setSelected(index);if(window.matchMedia("(max-width:720px)").matches)requestAnimationFrame(()=>{(index===null?menuScreen:detailScreen).current?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});});}
 return <section className="app-feature-showcase eh-container duo-showcase" aria-labelledby="duo-showcase-title">
  <div className="duo-device"><div className="duo-device-status" aria-hidden="true"><span>9:41</span><i/><span>● ● ● ▰</span></div><div className="duo-screens">
   <div className="duo-menu-screen" ref={menuScreen}><h2 id="duo-showcase-title">{language==="hi"?"पौष्टिक ऐप में आपके लिए क्या है?":language==="or"?"ପୌଷ୍ଟିକ୍ ଆପ୍‌ରେ କ’ଣ ଅଛି?":"What’s waiting for you on the Paustik app?"}</h2><p className="duo-intro"><UiText text="Everyday meals, occasional cravings and homemade favourites, all close to home."/></p><p className="duo-menu-hint"><UiText text="Tap a feature to explore"/></p>
    <div className="duo-app-grid" role="group" aria-label={t("Choose a feature")}>{features.map((item,index)=><button type="button" key={item.title} aria-pressed={selected===index} aria-controls="duo-preview-content" onClick={()=>show(index)}><span className="duo-app-icon" aria-hidden="true"><AppIcon name={item.icon}/></span><strong><UiText text={item.title}/></strong><span className="duo-choice-arrow" aria-hidden="true">→</span></button>)}</div><small><UiText text="Illustrative app preview"/></small>
   </div><div className="duo-fold" aria-hidden="true"/>
   <div className="duo-detail-screen" id="duo-preview-content" ref={detailScreen}><header><button type="button" className="duo-home-control" onClick={()=>show(null)} aria-label={t("Preview home")}><span aria-hidden="true">⌂</span><UiText text="Home"/></button><span><UiText text="Discover Paustik"/></span><span className="duo-screen-dot" aria-hidden="true"/></header>
    <div className="duo-preview-transition" key={selected??"home"} aria-live="polite" aria-atomic="true">
     {image&&<div className="duo-preview-photo"><Image src={image} alt={feature?t(feature.title)+" · "+t("Meal inspiration pictured. Actual dishes and availability vary by kitchen."):t("Home-style meal inspiration")} fill sizes="(max-width:720px) 90vw, 500px"/></div>}
     {selected===4&&<div className="duo-payment-preview" aria-hidden="true"><AppIcon name="jobs"/><span><UiText text="Local pickup. Local delivery."/></span><div><i/><i/><i/></div></div>}
     {selected===5&&<ol className="duo-tracking-preview">{["Preparing your meal","Packed · ready for courier","Picked up by courier","Delivered"].map(label=><li key={label}><span aria-hidden="true"/><UiText text={label}/></li>)}</ol>}
     <h3><UiText text={feature?.title??"Find your next meal"}/></h3><p><UiText text={feature?.body??"Choose your kitchen."}/></p><Link className="button" href={feature?.href??"/browse"}><UiText text={selected===4?"Explore local delivery":selected===2?"For Mother Kitchens":selected===5?"Sign in":"Open in Paustik"}/><span aria-hidden="true">→</span></Link><small><UiText text="Preview only. Continue in the app to see current availability."/></small>
    </div><div className="duo-home-indicator" aria-hidden="true"/>
   </div>
  </div></div>
 <div className="duo-download"><Link href="/#download"><UiText text="Download the app"/><span aria-hidden="true"> ↓</span></Link></div>
 </section>;
}


