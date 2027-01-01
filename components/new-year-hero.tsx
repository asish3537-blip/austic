"use client";
import Image from "next/image";
import Link from "next/link";
import {useRef,useState} from "react";
import {newYearPosters,type NewYearHeroRole} from "@/lib/new-year-hero";
import {useUiLanguage} from "./ui-language";
import "./new-year-hero.css";

type PromoVisual="meal"|"kitchen"|"delivery";
type PromoCard={id:string;title:string;subtitle:string;visual:PromoVisual;href?:string;action?:string};
const visualByRole:Record<NewYearHeroRole,PromoVisual>={CUSTOMER:"meal",MOTHER:"kitchen",DELIVERY_AGENT:"delivery",ADMIN:"meal"};
export function NewYearHero({role,seasonal=true}:{role:NewYearHeroRole;seasonal?:boolean}){
 const {language}=useUiLanguage();
 const copy=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 const [index,setIndex]=useState(0),rail=useRef<HTMLDivElement>(null);
 const kitchen:PromoCard={id:"kitchen",title:copy("From your kitchen to new beginnings","आपकी रसोई से नई शुरुआत","ଆପଣଙ୍କ ରୋଷେଇରୁ ନୂଆ ଆରମ୍ଭ"),subtitle:copy("Create your kitchen. Earn with Paustik.","अपनी रसोई शुरू करें। पौष्टिक से कमाएँ।","ନିଜ ରୋଷେଇ ଆରମ୍ଭ କରନ୍ତୁ। ପୌଷ୍ଟିକ ସହ ରୋଜଗାର।"),visual:"kitchen",...(role!=="ADMIN"?{href:"/account/workspaces?apply=MOTHER",action:copy("Create or switch →","बनाएँ या भूमिका बदलें →","ଆରମ୍ଭ କିମ୍ବା ଭୂମିକା ବଦଳାନ୍ତୁ →")}:{})};
 const delivery:PromoCard={id:"delivery",title:copy("Earn with ASAP Delivery","ASAP डिलीवरी से कमाएँ","ASAP ଡେଲିଭରି ସହ ରୋଜଗାର"),subtitle:copy("Deliver in your neighbourhood.","अपने पड़ोस में डिलीवरी करें।","ନିଜ ପଡ଼ୋଶରେ ଡେଲିଭରି କରନ୍ତୁ।"),visual:"delivery",...(role!=="ADMIN"?{href:"/account/workspaces?apply=DELIVERY_AGENT",action:copy("Join or switch →","जुड़ें या भूमिका बदलें →","ଯୋଗ ଦିଅନ୍ତୁ କିମ୍ବା ଭୂମିକା ବଦଳାନ୍ତୁ →")}:{})};
 const campaign:PromoCard[]=newYearPosters(role).map(p=>p.id==="mother-kitchen"?kitchen:p.id==="greeting"?{
  id:"greeting",title:copy("Happy New Year 2027","नव वर्ष 2027 की शुभकामनाएं","ଶୁଭ ନବବର୍ଷ ୨୦୨୭"),subtitle:copy("Joy, good health & new beginnings. — Asish Moharana","खुशियाँ, अच्छा स्वास्थ्य और नई शुरुआत। — आशीष मोहराणा","ଆନନ୍ଦ, ସୁସ୍ଥତା ଓ ନୂଆ ଆରମ୍ଭ। — ଆଶିଷ ମହାରଣା"),visual:visualByRole[role]
 }:{id:"launch",title:copy("A fresh start. A homemade meal.","नई शुरुआत। घर का खाना।","ନୂଆ ଆରମ୍ଭ। ଘରୋଇ ଭୋଜନ।"),subtitle:copy("Pilot launch · Discover local kitchens","पायलट लॉन्च · स्थानीय रसोई खोजें","ପାଇଲଟ୍ ଆରମ୍ଭ · ସ୍ଥାନୀୟ ରୋଷେଇ ଖୋଜନ୍ତୁ"),visual:"meal"});
 const meal:PromoCard={id:"meal",title:copy("Fresh from local kitchens","स्थानीय रसोई का ताज़ा खाना","ସ୍ଥାନୀୟ ରୋଷେଇର ତାଜା ଭୋଜନ"),subtitle:copy("Home-cooked meals, close to home","घर के पास घर का खाना","ଘର ପାଖରେ ଘରୋଇ ଭୋଜନ"),visual:"meal"};
 const sorted=role==="MOTHER"?[kitchen,meal,delivery]:role==="DELIVERY_AGENT"?[delivery,meal,kitchen]:[meal,kitchen,delivery];
 const cards=seasonal?[...campaign,delivery]:sorted;
 const label=copy("What's new on Paustik","पौष्टिक में क्या नया है","ପୌଷ୍ଟିକରେ ନୂଆ କଣ");
 function go(i:number){
  const el=rail.current;if(!el)return;
  const next=Math.max(0,Math.min(i,cards.length-1)),first=el.children[0] as HTMLElement,target=el.children[next] as HTMLElement;
  if(!first||!target)return;
  el.scrollTo({left:target.offsetLeft-first.offsetLeft,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  setIndex(next);
 }
 return <section className="pk-new-year-hero" aria-label={label} aria-roledescription="carousel">
   <div className="pk-promo-rail" ref={rail} tabIndex={0} role="group" aria-label={label+" · "+copy("Swipe or use arrow keys","स्वाइप करें या तीर कुंजियाँ दबाएँ","ସ୍ୱାଇପ୍ କରନ୍ତୁ କିମ୍ବା ତୀର କୀ ବ୍ୟବହାର କରନ୍ତୁ")} onKeyDown={event=>{if(event.target===event.currentTarget&&["ArrowLeft","ArrowRight","Home","End"].includes(event.key)){event.preventDefault();go(event.key==="Home"?0:event.key==="End"?cards.length-1:index+(event.key==="ArrowLeft"?-1:1))}}} onScroll={event=>{
    const el=event.currentTarget,first=el.children[0] as HTMLElement;if(!first)return;
    const distances=Array.from(el.children).map(child=>Math.abs((child as HTMLElement).offsetLeft-first.offsetLeft-el.scrollLeft));
    setIndex(distances.indexOf(Math.min(...distances)));
   }}>
    {cards.map((card,i)=>{
     const className="pk-promo-card pk-promo-"+card.visual;
     const content=<><div className="pk-promo-copy"><strong>{card.title}</strong><span>{card.subtitle}</span>{card.action&&<span className="pk-promo-action">{card.action}</span>}</div>
      <picture className="pk-promo-visual">
       <source media="(prefers-reduced-motion: no-preference)" srcSet={"/assets/workspace-promos/"+card.visual+".gif"}/>
       <Image src={"/assets/workspace-promos/"+card.visual+".webp"} width={320} height={320} alt="" loading={i===0?"eager":"lazy"} unoptimized/>
      </picture></>;
     return card.href?<Link key={card.id} id={role==="CUSTOMER"&&card.id==="kitchen"?"earn-with-paustik":undefined} className={className} href={card.href}>{content}</Link>:<article key={card.id} className={className} aria-label={card.title}>{content}</article>;
    })}
   </div>
 </section>
}
