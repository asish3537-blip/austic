"use client";
import {MarketSlides} from "./market-highlights";
import {UiDate,UiText,useUiLanguage} from "./ui-language";
import type {PartnerHighlight} from "@/lib/partner-work-highlights";

export function PartnerWorkHighlights({role,highlights,available=0,upcoming=0,todayCount=0,prepCount=0,reopenCount=0,name="",pending=0,active=0,kitchenName="",kitchenAlert=""}:{
  role:"MOTHER"|"DELIVERY_AGENT"; name?:string; pending?:number; active?:number; kitchenName?:string; kitchenAlert?:string; highlights:PartnerHighlight[]; todayCount?:number;prepCount?:number;reopenCount?:number;available?:number; upcoming?:number;
}) {
  const {language}=useUiLanguage();
  const copy=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
  const mother=role==="MOTHER";
  const title=mother?copy("Latest orders","नवीनतम ऑर्डर","ନୂତନ ଅର୍ଡର"):
    copy("Latest deliveries","नवीनतम डिलीवरी","ନୂତନ ଡେଲିଭରି");
  const cards=mother?[
    [copy("Today’s kitchen","आज की रसोई","ଆଜିର ରୋଷେଇ"),prepCount+" "+copy("servings to prepare","थालियाँ बनानी हैं","ଥାଳି ପ୍ରସ୍ତୁତ କରନ୍ତୁ"),"#incoming-orders",copy("View orders","ऑर्डर देखें","ଅର୍ଡର ଦେଖନ୍ତୁ")],
    [copy("Today’s menu","आज का मेन्यू","ଆଜିର ମେନୁ"),todayCount+" "+copy("listed meals","भोजन सूचीबद्ध","ତାଲିକାଭୁକ୍ତ ଭୋଜନ"),"#scheduled-menu",copy("Review menu","मेन्यू देखें","ମେନୁ ଦେଖନ୍ତୁ")],
    [copy("Plan ahead","योजना बनाएँ","ଆଗାମୀ ଯୋଜନା"),copy("Schedule a saved dish","सहेजा हुआ व्यंजन चुनें","ସଞ୍ଚିତ ଖାଦ୍ୟ ବାଛନ୍ତୁ"),"#weekly-menu",copy("Open menu editor","मेन्यू खोलें","ମେନୁ ଖୋଲନ୍ତୁ")]
  ]:[
    [copy("Ready nearby","पास में तैयार","ପାଖରେ ପ୍ରସ୍ତୁତ"),available+" "+copy("ready nearby","उपलब्ध डिलीवरी","ଉପଲବ୍ଧ ଡେଲିଭରି"),"#available-jobs",copy("Review offers","ऑफ़र देखें","ଅଫର ଦେଖନ୍ତୁ")],
    [copy("Coming up","आने वाली","ଆଗାମୀ"),upcoming+" "+copy("upcoming nearby","पास में आगामी","ପାଖରେ ଆଗାମୀ"),"#scheduled-deliveries",copy("View schedule","समय देखें","ସୂଚୀ ଦେଖନ୍ତୁ")],
    ...(reopenCount?[[copy("Declined offers","छोड़े गए ऑफ़र","ମନା କରିଥିବା ଅଫର"),reopenCount+" "+copy("still open","अभी उपलब्ध","ଏବେ ଉପଲବ୍ଧ"),"#declined-offers",copy("Review again","फिर देखें","ପୁଣି ଦେଖନ୍ତୁ")]]:[])
  ];
  const first={title:mother?copy("Kitchen overview","रसोई का विवरण","ରୋଷେଇ ସୂଚନା"):"ASAP Delivery",content:<section className="partner-highlight-card partner-hero-overview">
    <h1>{name?copy("Welcome, ","स्वागत है, ","ସ୍ୱାଗତ, ")+name:mother?kitchenName||copy("Mother Kitchen","मदर किचन","ମଦର କିଚେନ"):"ASAP Delivery"}</h1>
    <p>{mother?kitchenName:"ASAP Delivery"}</p>
    <div className="pk-hero-stats">
      {mother?<><div><strong>{prepCount}</strong><span>{copy("To prepare","तैयार करना है","ପ୍ରସ୍ତୁତ କରିବାକୁ")}</span></div><div><strong>{pending}</strong><span>{copy("Awaiting acceptance","स्वीकृति बाकी","ଗ୍ରହଣ ବାକି")}</span></div><div><strong>{todayCount}</strong><span>{copy("Listed today","आज सूचीबद्ध","ଆଜି ତାଲିକାଭୁକ୍ତ")}</span></div></>:<><div><strong>{available}</strong><span>{copy("Available offers","उपलब्ध ऑफ़र","ଉପଲବ୍ଧ ଅଫର")}</span></div><div><strong>{active}</strong><span>{copy("Assigned","असाइन किए गए","ଦିଆଯାଇଛି")}</span></div><div><strong>{upcoming}</strong><span>{copy("Upcoming","आगामी","ଆଗାମୀ")}</span></div></>}
    </div>
    {kitchenAlert&&<p><UiText text={kitchenAlert}/></p>}
    <a href={mother?"#incoming-orders":active?"#delivery-route":available?"#available-jobs":"#scheduled-deliveries"}>{mother?copy("View orders","ऑर्डर देखें","ଅର୍ଡର ଦେଖନ୍ତୁ"):active?copy("View active delivery","चालू डिलीवरी देखें","ସକ୍ରିୟ ଡେଲିଭରି ଦେଖନ୍ତୁ"):copy("Review offers","ऑफ़र देखें","ଅଫର ଦେଖନ୍ତୁ")} →</a>
  </section>};
  return <section className="partner-highlights" aria-label={title}>
    <MarketSlides video slides={[first,...highlights.slice(0,3).map(item=>({
      title:item.reference,
      content:<article className="partner-highlight-card">
        <div className="partner-highlight-meta"><small>{item.reference}</small><span className="partner-highlight-status">{item.status==="Delivery scheduled"?copy("Delivery scheduled","डिलीवरी निर्धारित","ଡେଲିଭରି ନିର୍ଦ୍ଧାରିତ"):<UiText text={item.status}/>}</span></div>
        <h3>{item.items.length?item.items.join(", "):<UiText text="View details"/>}</h3>
        <p>{copy("Scheduled delivery","निर्धारित डिलीवरी","ନିର୍ଦ୍ଧାରିତ ଡେଲିଭରି")} · <UiDate value={item.scheduledFor}/> IST</p>
        <a href={item.href} onClick={()=>{if(mother){const row=document.getElementById("order-"+item.id);const group=row?.closest<HTMLDetailsElement>("details.kitchen-order-day");if(group)group.open=true;}}}><UiText text={item.action}/> <span aria-hidden="true">→</span></a>
      </article>
    })),...cards.filter((_,index)=>index===2).map(([label,value,target,action])=>({title:label,content:
       <article className="partner-highlight-card partner-brief"><small>{label}</small><h3>{value}</h3>
       <a href={target} onClick={()=>{const el=document.getElementById(target.slice(1));if(el instanceof HTMLDetailsElement)el.open=true;}}>{action} →</a></article>}))]}/>
  </section>;
}
