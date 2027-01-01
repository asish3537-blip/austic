"use client";
import Image from "next/image";
import {useRef,useState} from "react";
import {newYearPosters,type NewYearHeroRole} from "@/lib/new-year-hero";
import {useUiLanguage} from "./ui-language";
import "./new-year-hero.css";

export function NewYearHero({role}:{role:NewYearHeroRole}){
 const {language}=useUiLanguage();
 const copy=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 const posters=newYearPosters(role),[index,setIndex]=useState(0);
 const dialog=useRef<HTMLDialogElement>(null),poster=posters[index];
 const previous=copy("Previous poster","पिछला पोस्टर","ପୂର୍ବ ପୋଷ୍ଟର");
 const next=copy("Next poster","अगला पोस्टर","ପରବର୍ତ୍ତୀ ପୋଷ୍ଟର");
 const open=copy("View full poster","पूरा पोस्टर देखें","ପୂରା ପୋଷ୍ଟର ଦେଖନ୍ତୁ");
 const title=poster.id==="greeting"?copy("Happy New Year 2027","नव वर्ष 2027 की शुभकामनाएं","ଶୁଭ ନବବର୍ଷ ୨୦୨୭"):poster.id==="launch"?copy("A fresh start. A homemade meal.","नई शुरुआत। घर का खाना।","ନୂଆ ଆରମ୍ଭ। ଘରୋଇ ଭୋଜନ।"):copy("From your kitchen, to new beginnings.","आपकी रसोई से नई शुरुआत।","ଆପଣଙ୍କ ରୋଷେଇରୁ ନୂଆ ଆରମ୍ଭ।");
 const subtitle=poster.id==="greeting"?copy("Warm wishes from Asish Moharana","आशीष मोहराणा की शुभकामनाएं","ଆଶିଷ ମହାରଣାଙ୍କ ଶୁଭେଚ୍ଛା"):poster.id==="launch"?copy("Paustik · New Year, new beginnings","पौष्टिक · नया साल, नई शुरुआत","ପୌଷ୍ଟିକ · ନୂଆ ବର୍ଷ, ନୂଆ ଆରମ୍ଭ"):copy("Empowering Mother Kitchens","मदर किचन का सशक्तिकरण","ମଦର କିଚେନର ସଶକ୍ତିକରଣ");
 function move(delta:number){setIndex(current=>(current+delta+posters.length)%posters.length)}
 return <section className="pk-new-year-hero" aria-label={copy("New Year 2027 posters","नव वर्ष 2027 पोस्टर","ନବବର୍ଷ ୨୦୨୭ ପୋଷ୍ଟର")} aria-roledescription="carousel" onKeyDown={event=>{if(event.target instanceof HTMLButtonElement&&(event.key==="ArrowLeft"||event.key==="ArrowRight")&&!dialog.current?.open){event.preventDefault();move(event.key==="ArrowLeft"?-1:1)}}}>
   <button type="button" className="pk-new-year-art" aria-label={open+": "+title} onClick={()=>dialog.current?.showModal()}>
    <Image src={poster.src} alt={poster.alt} width={960} height={1200} unoptimized loading={index===0?"eager":"lazy"}/>
   </button>
   <div className="pk-new-year-message">
    <div aria-live="polite"><strong>{title}</strong><p>{subtitle}</p></div>
    <button type="button" className="pk-new-year-open" onClick={()=>dialog.current?.showModal()}>{open} ↗</button>
    <div className="pk-new-year-controls" aria-label={copy("Choose a poster","पोस्टर चुनें","ପୋଷ୍ଟର ବାଛନ୍ତୁ")}>
     <button type="button" aria-label={previous} onClick={()=>move(-1)}>‹</button>
     <div>{posters.map((item,i)=><button key={item.id} type="button" aria-label={item.title} aria-pressed={index===i} onClick={()=>setIndex(i)}><span/></button>)}</div>
     <button type="button" aria-label={next} onClick={()=>move(1)}>›</button>
    </div>
   </div>
   <dialog className="pk-new-year-dialog" ref={dialog} aria-label={title} onClick={event=>{if(event.target===event.currentTarget)dialog.current?.close()}}>
    <button type="button" autoFocus onClick={()=>dialog.current?.close()} aria-label={copy("Close poster","पोस्टर बंद करें","ପୋଷ୍ଟର ବନ୍ଦ କରନ୍ତୁ")}>×</button>
    <Image src={poster.src} alt={poster.alt} width={960} height={1200} unoptimized loading="lazy"/>
   </dialog>
 </section>
}
