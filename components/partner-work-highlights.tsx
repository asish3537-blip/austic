"use client";
import {MarketSlides} from "./market-highlights";
import {UiDate,UiText,useUiLanguage} from "./ui-language";
import type {PartnerHighlight} from "@/lib/partner-work-highlights";

export function PartnerWorkHighlights({role,highlights,available=0,upcoming=0}:{
  role:"MOTHER"|"DELIVERY_AGENT"; highlights:PartnerHighlight[]; available?:number; upcoming?:number;
}) {
  const {language}=useUiLanguage();
  const copy=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
  const mother=role==="MOTHER";
  const title=mother?copy("Latest orders","नवीनतम ऑर्डर","ନୂତନ ଅର୍ଡର"):
    copy("Latest deliveries","नवीनतम डिलीवरी","ନୂତନ ଡେଲିଭରି");
  return <section className="partner-highlights" aria-label={title}>
    <h2>{title}</h2>
    {highlights.length>0?<MarketSlides slides={highlights.map(item=>({
      title:item.reference,
      content:<article className="partner-highlight-card">
        <div className="partner-highlight-meta"><small>{item.reference}</small><span className="partner-highlight-status">{item.status==="Delivery scheduled"?copy("Delivery scheduled","डिलीवरी निर्धारित","ଡେଲିଭରି ନିର୍ଦ୍ଧାରିତ"):<UiText text={item.status}/>}</span></div>
        <h3>{item.items.length?item.items.join(", "):<UiText text="View details"/>}</h3>
        {item.customer&&<p>{item.customer}</p>}
        <p>{copy("Scheduled delivery","निर्धारित डिलीवरी","ନିର୍ଦ୍ଧାରିତ ଡେଲିଭରି")} · <UiDate value={item.scheduledFor}/> IST</p>
        <a href={item.href} onClick={()=>{if(mother){const row=document.getElementById("order-"+item.id);const group=row?.closest<HTMLDetailsElement>("details.kitchen-order-day");if(group)group.open=true;}}}><UiText text={item.action}/> <span aria-hidden="true">→</span></a>
      </article>
    }))}/>:<article className="partner-highlight-card partner-highlight-empty">
      <h3><UiText text={mother?"No open orders yet":"No delivery assigned"}/></h3>
      <p>{mother?copy("New customer orders will appear here.","नए ग्राहक ऑर्डर यहाँ दिखाई देंगे।","ନୂତନ ଗ୍ରାହକ ଅର୍ଡର ଏଠାରେ ଦେଖାଯିବ।"):
        available?copy(available+" ready nearby",available+" पास में तैयार",available+" ପାଖରେ ପ୍ରସ୍ତୁତ"):
        upcoming?copy(upcoming+" upcoming nearby",upcoming+" आगामी डिलीवरी",upcoming+" ଆଗାମୀ ଡେଲିଭରି"):
        copy("Check for available jobs when you are ready.","तैयार होने पर उपलब्ध काम देखें।","ପ୍ରସ୍ତୁତ ହେଲେ ଉପଲବ୍ଧ କାମ ଦେଖନ୍ତୁ।")}</p>
      <a href={mother?"#incoming-orders":!available&&upcoming?"#scheduled-deliveries":"#available-jobs"}><UiText text={mother?"View open orders":!available&&upcoming?"Scheduled & preparing deliveries":"Available deliveries"}/> <span aria-hidden="true">→</span></a>
    </article>}
  </section>;
}
