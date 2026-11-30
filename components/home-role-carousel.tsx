"use client";
import {useEffect,useState} from "react";
import Image from "next/image";
import Link from "next/link";
import {UiText,useUiLanguage} from "@/components/ui-language";
const slides=[
 {role:"For customers",title:"A little home. In every meal.",body:"Find meals and homemade foods, choose a delivery time and follow your order.",image:"/assets/home-one-day-v2.webp",href:"/browse",cta:"Browse meals"},
 {role:"For Mother Kitchens",title:"Start a food business from home.",body:"Publish menus, set portions and preparation times, receive orders and hand packed food to a delivery partner.",image:"/assets/paustik-kitchen-poster-v2.webp",href:"/join/mother",cta:"Become a Mother Kitchen Partner"},
 {role:"For delivery partners",title:"Bring a little home to someone nearby.",body:"Local kitchens cook. Available local partners collect and deliver. Choose when to go online and check the ready orders offered in your service area.",image:"/assets/local-delivery-illustration.svg",href:"/delivery-guide",cta:"Explore local delivery"},
];
export function HomeRoleCarousel(){const [active,setActive]=useState(0),[focused,setFocused]=useState(false);const {t}=useUiLanguage();
 useEffect(()=>{const motion=matchMedia("(prefers-reduced-motion: reduce)");const timer=setInterval(()=>{if(!document.hidden&&!motion.matches&&!focused)setActive(value=>(value+1)%slides.length);},7000);return()=>clearInterval(timer);},[focused]);
 return <div className="home-role-carousel" aria-roledescription="carousel" aria-label={t("A place for customers, kitchens and delivery partners.")} onFocusCapture={()=>setFocused(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocused(false);}}>
 <div className="home-role-slides">{slides.map((slide,index)=><article key={slide.role} className={index===active?"home-role-slide is-active":"home-role-slide"} inert={index!==active} aria-hidden={index!==active}>
 <div className="home-role-copy"><span className="eh-eyebrow"><UiText text={slide.role}/></span>{index===0?<h1 id="eh-title"><UiText text={slide.title}/></h1>:<h2><UiText text={slide.title}/></h2>}<p><UiText text={slide.body}/></p><Link className="button" href={slide.href}><UiText text={slide.cta}/><span aria-hidden="true">→</span></Link></div>
 <div className="home-role-image"><Image src={slide.image} alt={t(slide.role)+" · "+t("Illustrative app preview")} fill sizes="(max-width:720px) 110px, 280px" priority={index===0}/></div>
 </article>)}</div><div className="home-role-indicators">{slides.map((slide,index)=><button type="button" key={slide.role} aria-label={t(slide.role)} aria-pressed={index===active} onClick={()=>setActive(index)}><span/></button>)}</div>
 <p className="hero-delivery-time"><UiText text="Neighbourhood Mother Kitchens"/><br/><UiText text="Choose a listed delivery time"/></p><p className="hero-mission-note"><UiText text="Support local mothers. Enjoy home-style meals nearby."/></p>
 </div>;
}
