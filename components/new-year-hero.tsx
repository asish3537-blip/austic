"use client";
import Image from "next/image";
import {useRef,useState} from "react";
import {newYearPosters,type NewYearHeroRole} from "@/lib/new-year-hero";
import {useUiLanguage} from "./ui-language";
import "./new-year-hero.css";

type PromoVisual="meal"|"kitchen"|"delivery";
const visualByRole:Record<NewYearHeroRole,PromoVisual>={CUSTOMER:"meal",MOTHER:"kitchen",DELIVERY_AGENT:"delivery",ADMIN:"meal"};
export function NewYearHero({role,seasonal=true}:{role:NewYearHeroRole;seasonal?:boolean}){
 const {language}=useUiLanguage();
 const copy=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 const posters=newYearPosters(role),[index,setIndex]=useState(0);
 const rail=useRef<HTMLDivElement>(null);
 const campaign=posters.map(p=>({
  title:p.id==="greeting"?copy("Happy New Year 2027","नव वर्ष 2027 की शुभकामनाएं","ଶୁଭ ନବବର୍ଷ ୨୦୨୭"):p.id==="launch"?copy("A fresh start. A homemade meal.","नई शुरुआत। घर का खाना।","ନୂଆ ଆରମ୍ଭ। ଘରୋଇ ଭୋଜନ।"):copy("From your kitchen, to new beginnings.","आपकी रसोई से नई शुरुआत।","ଆପଣଙ୍କ ରୋଷେଇରୁ ନୂଆ ଆରମ୍ଭ।"),
  subtitle:p.id==="greeting"?copy("Joy, good health & new beginnings. — Asish Moharana","खुशियाँ, अच्छा स्वास्थ्य और नई शुरुआत। — आशीष मोहराणा","ଆନନ୍ଦ, ସୁସ୍ଥତା ଓ ନୂଆ ଆରମ୍ଭ। — ଆଶିଷ ମହାରଣା"):p.id==="launch"?copy("Pilot launch · Discover local Mother Kitchens","पायलट लॉन्च · स्थानीय मदर किचन खोजें","ପାଇଲଟ୍ ଆରମ୍ଭ · ସ୍ଥାନୀୟ ମଦର କିଚେନ୍ ଖୋଜନ୍ତୁ"):copy("Empowering Mother Kitchens · Connecting neighbourhoods","मदर किचन का सशक्तिकरण · पड़ोस से जुड़ें","ମଦର କିଚେନର ସଶକ୍ତିକରଣ · ପଡ଼ୋଶୀଙ୍କୁ ସଂଯୋଗ"),
  visual:(p.id==="mother-kitchen"?"kitchen":p.id==="launch"?"meal":visualByRole[role]) as PromoVisual
 }));
 const evergreen=[
  {title:copy("Fresh from a Mother Kitchen","मदर किचन का ताज़ा खाना","ମଦର କିଚେନର ତାଜା ଭୋଜନ"),subtitle:copy("Home-cooked meals, close to home","घर के पास घर का खाना","ଘର ପାଖରେ ଘରୋଇ ଭୋଜନ"),visual:"meal" as const},
  {title:copy("Made with care","प्यार से बनाया","ଯତ୍ନରେ ପ୍ରସ୍ତୁତ"),subtitle:copy("Local kitchens. Everyday nourishment.","स्थानीय रसोई। हर दिन पोषण।","ସ୍ଥାନୀୟ ରୋଷେଇ। ପ୍ରତିଦିନ ପୋଷଣ।"),visual:"kitchen" as const},
  {title:copy("Home to home, with ASAP","ASAP के साथ घर से घर","ASAP ସହ ଘରରୁ ଘରକୁ"),subtitle:copy("Tiffins and small parcels, delivered nearby","टिफिन और छोटे पार्सल की डिलीवरी","ଟିଫିନ୍ ଓ ଛୋଟ ପାର୍ସଲ୍ ଡେଲିଭରି"),visual:"delivery" as const}
 ];
 const sorted=role==="MOTHER"?[evergreen[1],evergreen[0],evergreen[2]]:role==="DELIVERY_AGENT"?[evergreen[2],evergreen[0],evergreen[1]]:evergreen;
 const cards=seasonal?campaign:sorted;
 const label=seasonal?copy("New Year 2027 postcards","नव वर्ष 2027 कार्ड","ନବବର୍ଷ ୨୦୨୭ କାର୍ଡ"):copy("What's new","क्या नया है","ନୂଆ କଣ");
 function go(i:number){
  const el=rail.current;if(!el)return;
  const next=Math.max(0,Math.min(i,cards.length-1)),first=el.children[0] as HTMLElement,target=el.children[next] as HTMLElement;
  if(!first||!target)return;
  el.scrollTo({left:target.offsetLeft-first.offsetLeft,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  setIndex(next);
 }
 return <section className="pk-new-year-hero" aria-label={label} aria-roledescription="carousel">
   <div className="pk-promo-rail" ref={rail} tabIndex={0} role="group" aria-label={label} onKeyDown={event=>{if(event.target===event.currentTarget&&(event.key==="ArrowLeft"||event.key==="ArrowRight")){event.preventDefault();go(index+(event.key==="ArrowLeft"?-1:1))}}} onScroll={event=>{
    const el=event.currentTarget,first=el.children[0] as HTMLElement;if(!first)return;
    const distances=Array.from(el.children).map(child=>Math.abs((child as HTMLElement).offsetLeft-first.offsetLeft-el.scrollLeft));
    setIndex(distances.indexOf(Math.min(...distances)));
   }}>
    {cards.map((card,i)=><article key={card.title} className={"pk-promo-card pk-promo-"+card.visual} aria-label={card.title}>
      <div className="pk-promo-copy"><strong>{card.title}</strong><span>{card.subtitle}</span></div>
      <picture className="pk-promo-visual">
       <source media="(prefers-reduced-motion: no-preference)" srcSet={"/assets/workspace-promos/"+card.visual+".gif"}/>
       <Image src={"/assets/workspace-promos/"+card.visual+".webp"} width={320} height={320} alt="" loading={i===0?"eager":"lazy"} unoptimized/>
      </picture>
    </article>)}
   </div>
   <div className="pk-promo-controls">
    <button type="button" className="pk-new-year-arrow" aria-label={copy("Previous postcard","पिछला कार्ड","ପୂର୍ବ କାର୍ଡ")} disabled={index===0} onClick={()=>go(index-1)}>‹</button>
    <div className="pk-promo-dots">{cards.map((card,i)=><button key={card.title} type="button" aria-label={card.title} aria-pressed={index===i} onClick={()=>go(i)}/>)}</div>
    <button type="button" className="pk-new-year-arrow" aria-label={copy("Next postcard","अगला कार्ड","ପରବର୍ତ୍ତୀ କାର୍ଡ")} disabled={index===cards.length-1} onClick={()=>go(index+1)}>›</button>
   </div>

 </section>
}
