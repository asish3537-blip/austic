"use client";
import "./operations.css";
import {useEffect,useState} from "react";
import type {loadPartnerIncome} from "@/lib/partner-income";
import {incomeMoney} from "@/lib/earnings-estimates";
import Link from "next/link";
import {AppIcon} from "./app-icon";
import {UiDate,UiText,useUiLanguage} from "./ui-language";
import {demandTotal} from "@/lib/tomorrow-demand";
import type {Demand} from "./mother-demand";
import type {PartnerHighlight} from "@/lib/partner-work-highlights";
export function PartnerWorkHighlights({role,highlights,upcoming=0,prepCount=0,available=0,pending=0,active=0,kitchenName="",kitchenAlert="",locationValue="",locationStatus="",tomorrowDemand}:{
  role:"MOTHER"|"DELIVERY_AGENT"; tomorrowDemand?:Demand; name?:string; pending?:number; active?:number; kitchenName?:string; kitchenAlert?:string; locationValue?:string; locationStatus?:string; highlights:PartnerHighlight[]; todayCount?:number;prepCount?:number;paidToday?:number;qrToday?:number;unpaidToday?:number;reopenCount?:number;available?:number; upcoming?:number;
}) {
  const {language,t}=useUiLanguage();
  const copy=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
  const mother=role==="MOTHER";
  const [income,setIncome]=useState<Awaited<ReturnType<typeof loadPartnerIncome>>|null>(null);
  useEffect(()=>{
    let seq=0;
    async function refresh(){
      const id=++seq;
      try{
        const response=await fetch("/api/partner/earnings?days=30",{cache:"no-store"});
        const value=response.ok?await response.json():null;
        if(id===seq)setIncome(value);
      }catch{if(id===seq)setIncome(null)}
    }
    void refresh();
    window.addEventListener("paustik-income-updated",refresh);
    window.addEventListener("focus",refresh);
    return ()=>{seq++;window.removeEventListener("paustik-income-updated",refresh);window.removeEventListener("focus",refresh)};
  },[role]);
  const locationLabel=mother?t("Kitchen location"):t("Pickup area");
  const locationHref=mother?"#kitchen-location":"/account/settings#delivery-preferences";
  function openLocalSection(href:string){
    if(!href.startsWith("#"))return;
    const el=document.getElementById(href.slice(1));
    for(let group=el?.closest<HTMLDetailsElement>("details");group;group=group.parentElement?.closest<HTMLDetailsElement>("details")??null)group.open=true;
    if(el instanceof HTMLDetailsElement)el.open=true;
  }
  return <>
  <section className="ops-overview" aria-label={t(mother?"Latest orders":"Latest deliveries")}>
  <h1>{mother?kitchenName||t("Mother Kitchen"):"ASAP Delivery"}</h1>
  <Link href={locationHref} onClick={()=>openLocalSection(locationHref)}><AppIcon name="route"/> {locationLabel} · {locationValue?t(locationValue):t("Settings")} {locationStatus&&t(locationStatus)}</Link>
  {kitchenAlert&&<p role="status">{t(kitchenAlert)}</p>}
  <div className="ops-grid">
    <a href={mother?"#incoming-orders":"#available-jobs"}><strong>{mother?pending:available}</strong>{t(mother?"Incoming orders":"Available offers")}</a>
    <a href={mother?"#incoming-orders":"#delivery-route"}><strong>{active}</strong>{t(mother?"Active orders":"Assigned deliveries")}</a>
    {mother&&<a href="#incoming-orders"><strong>{prepCount}</strong>{t("To prepare")}</a>}
    {!mother&&upcoming>0&&<a href="#scheduled-deliveries"><strong>{upcoming}</strong>{t("Scheduled deliveries")}</a>}
    {mother&&tomorrowDemand&&<a href="#tomorrow-demand" onClick={()=>openLocalSection("#tomorrow-demand")}><strong>{demandTotal(tomorrowDemand)}</strong>{copy("Tomorrow’s demand","कल की माँग","ଆସନ୍ତାକାଲିର ଚାହିଦା")}</a>}
  </div>
  {highlights.length>0&&<details className="ops-updates"><summary>{t(mother?"Latest orders":"Latest deliveries")}</summary>
    {highlights.map(item=><a key={item.id} href={item.href} onClick={()=>openLocalSection(item.href)}>
      <strong>{item.reference} · <UiText text={item.status}/></strong>
      <small><UiDate value={item.scheduledFor}/> IST · <UiText text={item.action}/></small>
    </a>)}
  </details>}
  {income&&<dl className="ops-grid">{[
    [copy("Potential · estimate","संभावित · अनुमान","ସମ୍ଭାବ୍ୟ · ଆକଳନ"),income.totals.futureEstimate],
    [t("Recorded earnings")+" · 30d",income.totals.recorded],
    [t("Available for payout"),income.requestable],
    [t("Pending payouts"),income.pendingPayout],
    [copy("Paid out · 30d","भुगतान · 30 दिन","ପ୍ରଦତ୍ତ · ୩୦ ଦିନ"),income.totals.payoutPaid]
  ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{incomeMoney(Number(value))}</dd></div>)}</dl>}
  <a href={mother?"#kitchen-income":"#rider-income"} onClick={()=>openLocalSection(mother?"#kitchen-income":"#rider-income")}>{t("Earnings")} · {t("Available for payout")} →</a>
  </section>
    <div className="pk-partner-hero-services pk-partner-quick-grid">
      {mother?<><a href="#weekly-menu" onClick={()=>openLocalSection("#weekly-menu")}><AppIcon name="calendar"/>{t("Manage menu")}</a><a href="#incoming-orders" onClick={()=>openLocalSection("#incoming-orders")}><AppIcon name="orders"/>{copy("View orders","ऑर्डर देखें","ଅର୍ଡର ଦେଖନ୍ତୁ")}</a></>:<><a href="#available-jobs"><AppIcon name="jobs"/>{t("Available deliveries")}</a><a href="#delivery-route"><AppIcon name="route"/>{t("Assigned deliveries")}</a></>}
    </div>
  </>;
}
