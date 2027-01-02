"use client";
import Link from "next/link";
import {HeroFoodVideo} from "./hero-food-video";
import {NewYearHero} from "@/components/new-year-hero";
import {newYearHeroActive} from "@/lib/new-year-hero";
import {AppIcon} from "./app-icon";
import {MarketSlides} from "./market-highlights";
import {UiDate,UiText,useUiLanguage} from "./ui-language";
import {demandTotal} from "@/lib/tomorrow-demand";
import {DemandStats,type Demand} from "./mother-demand";
import type {PartnerHighlight} from "@/lib/partner-work-highlights";

export function PartnerWorkHighlights({role,highlights,available=0,upcoming=0,todayCount=0,prepCount=0,paidToday=0,qrToday=0,unpaidToday=0,reopenCount=0,name="",pending=0,active=0,kitchenName="",kitchenAlert="",locationValue="",locationStatus="",tomorrowDemand}:{
  role:"MOTHER"|"DELIVERY_AGENT"; tomorrowDemand?:Demand; name?:string; pending?:number; active?:number; kitchenName?:string; kitchenAlert?:string; locationValue?:string; locationStatus?:string; highlights:PartnerHighlight[]; todayCount?:number;prepCount?:number;paidToday?:number;qrToday?:number;unpaidToday?:number;reopenCount?:number;available?:number; upcoming?:number;
}) {
  const {language,t}=useUiLanguage();
  const copy=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
  const mother=role==="MOTHER";
  const seasonal=newYearHeroActive();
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
    {mother&&<div className="pk-hero-stats"><div><strong>{paidToday}</strong><span>{copy("Paid today","आज भुगतान","ଆଜି ଦେୟ")}</span></div><div><strong>{qrToday}</strong><span>{copy("QR on delivery","डिलीवरी पर QR","ଡେଲିଭରିରେ QR")}</span></div><div><strong>{unpaidToday}</strong><span>{copy("Unpaid demand","अवैतनिक मांग","ବାକି ଚାହିଦା")}</span></div></div>}
    {mother&&tomorrowDemand?<div className="pk-hero-demand"><div className="pk-hero-demand-total"><span>{copy("Tomorrow’s meal demand","कल की भोजन मांग","ଆସନ୍ତାକାଲିର ଭୋଜନ ଚାହିଦା")}</span><strong>{demandTotal(tomorrowDemand)}</strong></div><DemandStats demand={tomorrowDemand}/><small>{prepCount} {copy("to prepare today","आज तैयार करने हैं","ଆଜି ପ୍ରସ୍ତୁତ କରିବାକୁ")}</small></div>:<div className="pk-hero-stats">
      {mother?<><div><strong>{prepCount}</strong><span>{copy("To prepare","तैयार करना है","ପ୍ରସ୍ତୁତ କରିବାକୁ")}</span></div><div><strong>{pending}</strong><span>{copy("Awaiting acceptance","स्वीकृति बाकी","ଗ୍ରହଣ ବାକି")}</span></div><div><strong>{todayCount}</strong><span>{copy("Listed today","आज सूचीबद्ध","ଆଜି ତାଲିକାଭୁକ୍ତ")}</span></div></>:<><div><strong>{available}</strong><span>{copy("Available offers","उपलब्ध ऑफ़र","ଉପଲବ୍ଧ ଅଫର")}</span></div><div><strong>{active}</strong><span>{copy("Assigned","असाइन किए गए","ଦିଆଯାଇଛି")}</span></div><div><strong>{upcoming}</strong><span>{copy("Upcoming","आगामी","ଆଗାମୀ")}</span></div></>}
    </div>}
    {kitchenAlert&&<p><UiText text={kitchenAlert}/></p>}
    <a href={mother?(tomorrowDemand?"#tomorrow-demand":"#incoming-orders"):active?"#delivery-route":available?"#available-jobs":"#scheduled-deliveries"}>{mother?copy("Review meal demand","भोजन मांग देखें","ଭୋଜନ ଚାହିଦା ଦେଖନ୍ତୁ"):active?copy("View active delivery","चालू डिलीवरी देखें","ସକ୍ରିୟ ଡେଲିଭରି ଦେଖନ୍ତୁ"):copy("Review offers","ऑफ़र देखें","ଅଫର ଦେଖନ୍ତୁ")} →</a>
  </section>};
  const locationLabel=mother?t("Kitchen location"):t("Pickup area");
  const locationHref=mother?"#kitchen-location":"/account/settings#delivery-preferences";
  function openLocalSection(href:string){
    if(!href.startsWith("#"))return;
    const el=document.getElementById(href.slice(1));
    for(let group=el?.closest<HTMLDetailsElement>("details");group;group=group.parentElement?.closest<HTMLDetailsElement>("details")??null)group.open=true;
    if(el instanceof HTMLDetailsElement)el.open=true;
  }
  return <>
  <div className="pk-partner-fold">
  <section className="partner-highlights pk-partner-discovery-hero" aria-label={title}>
    <HeroFoodVideo/>
    <div className="pk-partner-hero-tools">
      <Link className="pk-partner-location" href={locationHref} onClick={()=>openLocalSection(locationHref)}>
        <AppIcon name="route"/><span><small>{locationLabel}</small><strong>{locationValue?t(locationValue):mother?t("Add your kitchen pickup pin"):copy("Save a pickup area in Settings.","सेटिंग्स में पिकअप क्षेत्र सहेजें।","ସେଟିଂସ୍‌ରେ ପିକ୍‌ଅପ୍ ଅଞ୍ଚଳ ସେଭ୍ କରନ୍ତୁ।")}</strong></span>
      </Link>
      {locationStatus&&<span className="pk-partner-location-status">{t(locationStatus)}</span>}
    </div>
    <MarketSlides video sharedBackdrop slides={[first,...highlights.slice(0,3).map(item=>({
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
  </section>
  <NewYearHero role={role} seasonal={seasonal}/>
  </div>
    <div className="pk-partner-hero-services pk-partner-quick-grid">
      {mother?<><a href="#weekly-menu" onClick={()=>openLocalSection("#weekly-menu")}><AppIcon name="calendar"/>{t("Manage menu")}</a><a href="#incoming-orders" onClick={()=>openLocalSection("#incoming-orders")}><AppIcon name="orders"/>{copy("View orders","ऑर्डर देखें","ଅର୍ଡର ଦେଖନ୍ତୁ")}</a></>:<><a href="#available-jobs"><AppIcon name="jobs"/>{t("Available deliveries")}</a><a href="#delivery-route"><AppIcon name="route"/>{t("Assigned deliveries")}</a></>}
    </div>
  </>;
}
