"use client";
import Link from "next/link";
import {useCallback,useEffect,useRef,useState,type ReactNode} from "react";
import {useCarouselRotation} from "./use-carousel-rotation";
import {HeroFoodVideo} from "./hero-food-video";
import {useOfferWords} from "./coupon-shelf";

export function MarketSlides({children,slides,greeting,video=false,sharedBackdrop=false,service="food",controlTargetId,afterSlides,trailingControl}:{afterSlides?:ReactNode;trailingControl?:ReactNode;controlTargetId?:string;video?:boolean;sharedBackdrop?:boolean;service?:"food"|"school";children?:ReactNode;greeting?:ReactNode;slides?:{title:string;content:ReactNode}[]}){
 const w=useOfferWords(),track=useRef<HTMLDivElement>(null),root=useRef<HTMLDivElement>(null),[slide,setSlide]=useState(0);
 const titles=[w("Offers","ऑफ़र","ଅଫର୍"),w("Meal plans","भोजन योजना","ଭୋଜନ ଯୋଜନା"),w("Paustik Food Store","पौष्टिक फूड स्टोर","ପୌଷ୍ଟିକ ଫୁଡ୍ ଷ୍ଟୋର୍")];
 const cards=slides??[
  {title:titles[0],content:children},
  {title:titles[1],content:<section className="live-meal-offer pk-plan"><h2>{titles[1]}</h2><p>{w("Choose 3–7 days with one kitchen.","एक रसोई से 3–7 दिन चुनें।","ଗୋଟିଏ ରୋଷେଇଘରରୁ ୩–୭ ଦିନ ବାଛନ୍ତୁ।")}</p><Link href="/customer/dashboard?mode=subscription#customer-discover">{w("Plan meals","भोजन चुनें","ଭୋଜନ ବାଛନ୍ତୁ")} →</Link></section>},
  {title:titles[2],content:<section className="live-meal-offer pk-pantry"><h2>{titles[2]}</h2><p>{w("Sattu, pickles and sweets","सत्तू, अचार और मिठाइयाँ","ଛତୁଆ, ଆଚାର ଓ ମିଠା")}</p><Link href="/customer/marketplace">{w("Visit food shop","दुकान देखें","ଦୋକାନ ଦେଖନ୍ତୁ")} →</Link></section>},
 ];
 const current=Math.min(slide,cards.length-1);
 const dotCount=Math.min(5,cards.length),dotStart=Math.max(0,Math.min(current-2,cards.length-dotCount));
 // On rotation or viewport changes, keep the current slide snapped to its exact position.
 useEffect(()=>{const el=track.current;if(!el)return;let previousWidth=el.clientWidth;const observer=new ResizeObserver(()=>{if(previousWidth===el.clientWidth)return;previousWidth=el.clientWidth;const first=el.children[0] as HTMLElement|undefined,target=el.children[current] as HTMLElement|undefined;if(first&&target)el.scrollTo({left:target.offsetLeft-first.offsetLeft,behavior:"instant"});});observer.observe(el);return()=>observer.disconnect();},[current]);
 const go=useCallback((i:number,wrap=true)=>{const el=track.current;if(!el)return;const index=Math.max(0,Math.min(i,cards.length-1));const first=el.children[0] as HTMLElement|undefined,target=el.children[index] as HTMLElement|undefined;if(!first||!target)return;setSlide(index);el.scrollTo({left:target.offsetLeft-first.offsetLeft,behavior:wrap||window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});},[cards.length]);
 const rotation=useCarouselRotation(root,current,cards.length,go);
 return <div ref={root} className={"pk-slider"+(slides?" pk-personalized":"")+(greeting?" pk-has-greeting":"")+(video?" pk-video-hero":"")} role="region" aria-label={w("Latest for you","आपके लिए नया","ଆପଣଙ୍କ ପାଇଁ ନୂଆ")} aria-roledescription="carousel">
 {video&&!sharedBackdrop&&<HeroFoodVideo service={service} controlTargetId={controlTargetId}/>}
 {greeting&&<header className="customer-home-greeting">{greeting}</header>}
 <div className="pk-track" ref={track} tabIndex={0} onKeyDown={e=>{if(e.target!==e.currentTarget)return;if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();go(current+(e.key==="ArrowLeft"?-1:1));}}} onScroll={e=>{
 const el=e.currentTarget;
 const first=el.children[0] as HTMLElement|undefined;if(!first)return;let best=0,distance=Infinity;Array.from(el.children).forEach((child,i)=>{const d=Math.abs((child as HTMLElement).offsetLeft-first.offsetLeft-el.scrollLeft);if(d<distance){best=i;distance=d;}});setSlide(best);
 }}>
 {cards.map((card,i)=><div className="pk-slide" key={i} role="group" aria-roledescription="slide" aria-label={(i+1)+" / "+cards.length+": "+card.title}>{card.content}</div>)}
 </div>
 {afterSlides}
 {cards.length>1&&<button className="pk-carousel-rotation" type="button" onClick={rotation.toggle} aria-label={rotation.paused?w("Play slides","स्लाइड चलाएँ","ସ୍ଲାଇଡ୍ ଚଲାନ୍ତୁ"):w("Pause slides","स्लाइड रोकें","ସ୍ଲାଇଡ୍ ବନ୍ଦ କରନ୍ତୁ")} title={rotation.paused?w("Play slides","स्लाइड चलाएँ","ସ୍ଲାଇଡ୍ ଚଲାନ୍ତୁ"):w("Pause slides","स्लाइड रोकें","ସ୍ଲାଇଡ୍ ବନ୍ଦ କରନ୍ତୁ")}>{rotation.paused?"▶":"Ⅱ"}</button>}
 <div className={"pk-carousel-controls"+(trailingControl?" pk-carousel-controls-with-playback":"")}><button type="button" className="pk-arrow" aria-label={w("Previous update","पिछला अपडेट","ପୂର୍ବ ଅପଡେଟ୍")} disabled={current===0} onClick={()=>go(current-1)}>‹</button><div className="pk-dots">{cards.slice(dotStart,dotStart+dotCount).map((card,i)=><button type="button" key={dotStart+i} aria-label={card.title} aria-pressed={current===dotStart+i} onClick={()=>go(dotStart+i)}/>)}</div><button type="button" className="pk-arrow" aria-label={w("Next update","अगला अपडेट","ପରବର୍ତ୍ତୀ ଅପଡେଟ୍")} disabled={current===cards.length-1} onClick={()=>go(current+1)}>›</button>{trailingControl}</div>
 </div>
}
export function ProductChoices({category,choose}:{category:string;choose:(s:string)=>void}){
 const w=useOfferWords();
 const items=[
 ["ALL",w("All","सभी","ସବୁ"),"home-homemade-v2.webp"],
 ["SATTU",w("Breakfast","नाश्ता","ଜଳଖିଆ"),"sonali-sattu-illustration-v1.webp"],
 ["SWEETS",w("Sweets","मिठाई","ମିଠା"),"sonali-chhena-poda-illustration-v1.webp"],
 ["PICKLES",w("Pickles","अचार","ଆଚାର"),"sonali-mango-pickle-illustration-v1.jpg"],
 ["OTHER",w("Other","अन्य","ଅନ୍ୟ"),"home-regional.avif"]];
 return <div className="pk-choices" role="group" aria-label={w("Category","श्रेणी","ବର୍ଗ")}>
 {items.map(([id,name,img])=><button type="button" key={id} aria-pressed={category===id} onClick={()=>choose(id)}><span style={{backgroundImage:"url(/assets/"+img+")"}}/>{name}</button>)}
 </div>
}
export function KitchenSamples(){
 const w=useOfferWords();
 const [qty,change]=useState<Record<string,number>>({});
 const servings=w("Servings","परोस","ପରିବେଷଣ");
 const menu=[w("Veg lite","वेज लाइट","ଭେଜ୍ ଲାଇଟ୍")+" · ₹69",w("Egg meal","अंडा थाली","ଅଣ୍ଡା ଥାଳି")+" · ₹79",w("Chicken combo","चिकन कॉम्बो","ଚିକେନ କମ୍ବୋ")+" · ₹99"];
 return <section className="pk-samples">
 <h2>{w("Kitchen preview","रसोई पूर्वावलोकन","ରୋଷେଇଘର ପୂର୍ବଦୃଶ୍ୟ")}</h2>
 <p>{w("Proposed lunches through 25 Dec 2026 · Orders closed","25 दिसंबर 2026 तक प्रस्तावित भोजन · ऑर्डर बंद","୨୫ ଡିସେମ୍ବର ୨୦୨୬ ପର୍ଯ୍ୟନ୍ତ ପ୍ରସ୍ତାବିତ ମଧ୍ୟାହ୍ନ ଭୋଜନ · ଅର୍ଡର ବନ୍ଦ")}</p>
 <div>{[["Lakshmi Kitchen","odia-thali.webp"],["Arnapura Kitchen","pilot-chicken-curry.jpg"]].map(([name,img])=><article key={name}><div style={{backgroundImage:"url(/assets/"+img+")"}}/><h3>{name}</h3><div className="pk-servings-head">{servings}</div>{menu.map(m=><label className="pk-serving-row" key={m}><span>{m.split(" · ")[0]} <b>{m.split(" · ")[1]}</b></span><select aria-label={name+" "+m+" "+servings} value={qty[name+m]??1} onChange={e=>change({...qty,[name+m]:Number(e.target.value)})}>{Array.from({length:11},(_,i)=><option value={i} key={i}>{i}</option>)}</select></label>)}</article>)}</div></section>
}
