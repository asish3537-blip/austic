"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {AsapDeliveryNote} from "@/components/asap-delivery-brand";
import {UiText,useUiLanguage} from "@/components/ui-language";
const slides=[
 {role:"For customers",title:"A little home. In every meal.",body:"Find nearby Mother Kitchens, choose a meal and delivery time, then follow your order.",href:"/sign-in",cta:"Sign in to browse meals"},
 {role:"For Mother Kitchens",title:"Share a little home. Cook nearby.",body:"Share your menu, set portions and preparation times, then prepare orders for your neighbourhood.",href:"/join/mother",cta:"Start your kitchen"},
 {role:"For delivery partners",title:"Deliver a little home. Stay local.",body:"Go online when available, accept local pickups and deliver home-style food to nearby customers.",href:"/delivery-guide",cta:"Join local delivery"},
];
export function HomeRoleCarousel(){const [active,setActive]=useState(0),[focused,setFocused]=useState(false);const {t}=useUiLanguage();
 useEffect(()=>{const motion=matchMedia("(prefers-reduced-motion: reduce)");const timer=setInterval(()=>{if(!document.hidden&&!motion.matches&&!focused)setActive(value=>(value+1)%slides.length);},7000);return()=>clearInterval(timer);},[focused]);
 return <div className="home-role-carousel" aria-roledescription="carousel" aria-label={t("A place for customers, kitchens and delivery partners.")} onFocusCapture={()=>setFocused(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocused(false);}}>
 <div className="home-role-slides">{slides.map((slide,index)=><article key={slide.role} className={index===active?"home-role-slide is-active":"home-role-slide"} inert={index!==active} aria-hidden={index!==active}>
 <div className="home-role-copy"><span className="eh-eyebrow"><UiText text={slide.role}/></span>{index===0?<h1 id="eh-title"><UiText text={slide.title}/>{" "}<span className="customer-hero-second-line"><UiText text="Cooked nearby."/></span></h1>:<h2><UiText text={slide.title}/></h2>}<p><UiText text={slide.body}/></p><Link className="button" href={slide.href}><UiText text={slide.cta}/><span aria-hidden="true">→</span></Link></div>
 </article>)}</div><div className="home-role-indicators">{slides.map((slide,index)=><button type="button" key={slide.role} aria-label={t(slide.role)} aria-pressed={index===active} onClick={()=>setActive(index)}><span/></button>)}</div>
 <div className="home-account-links"><Link href="/sign-in"><UiText text="Sign in"/><span aria-hidden="true">→</span></Link><Link href="/sign-up"><UiText text="Create your account"/><span aria-hidden="true">→</span></Link></div>
 <p className="hero-mission-note"><UiText text="Support local mothers. Enjoy home-style meals nearby."/></p>
 <AsapDeliveryNote role="home"/>
 </div>;
}
