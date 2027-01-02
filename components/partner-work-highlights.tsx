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
export function PartnerWorkHighlights({role,highlights,upcoming=0,paidToday=0,qrToday=0,unpaidToday=0,prepCount=0,available=0,pending=0,active=0,kitchenName="",kitchenAlert="",locationValue="",locationStatus="",tomorrowDemand,workMetrics,onMetric}:{
  role:"MOTHER"|"DELIVERY_AGENT"; tomorrowDemand?:Demand; name?:string; pending?:number; active?:number; kitchenName?:string; kitchenAlert?:string; locationValue?:string; locationStatus?:string; highlights:PartnerHighlight[]; todayCount?:number;prepCount?:number;paidToday?:number;qrToday?:number;unpaidToday?:number;reopenCount?:number;available?:number; upcoming?:number; workMetrics?:{label:string;value:number;href:string;stage?:string}[];onMetric?:(stage:string)=>void;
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
  <section className="ops-overview pk-partner-overview" aria-label={t(mother?"Latest orders":"Latest deliveries")}>
  <div className="pk-partner-overview-head"><h1>{mother?kitchenName||t("Mother Kitchen"):"ASAP Delivery"}</h1>{locationStatus&&<span className="pk-partner-online" data-online={locationStatus==="Online"}>{t(locationStatus)}</span>}</div>
  <Link className="pk-partner-location" href={locationHref} onClick={()=>openLocalSection(locationHref)}><AppIcon name="route"/><span>{locationLabel} · {locationValue?t(locationValue):t("Settings")}</span><span aria-hidden="true">›</span></Link>
  {kitchenAlert&&<p role="status">{t(kitchenAlert)}</p>}
  <div className="ops-grid pk-partner-metrics">
    {(workMetrics??(mother?[
     {label:"Incoming orders",value:pending,href:"#incoming-orders"},
     {label:"Active orders",value:active,href:"#incoming-orders"},
     {label:"To prepare",value:prepCount,href:"#incoming-orders"},
     ...(tomorrowDemand?[{label:"Tomorrow’s demand",value:demandTotal(tomorrowDemand),href:"#tomorrow-demand"}]:[])
    ]:[
     {label:"Available offers",value:available,href:"#available-jobs"},
     {label:"Assigned deliveries",value:active,href:"#delivery-route"},
     ...(upcoming>0?[{label:"Scheduled deliveries",value:upcoming,href:"#scheduled-deliveries"}]:[])
    ])).map(metric=><a key={metric.label} href={metric.href} onClick={()=>{if("stage" in metric&&metric.stage)onMetric?.(metric.stage as string);openLocalSection(metric.href)}}><strong>{metric.value}</strong><span>{t(metric.label)}</span></a>)}
  </div>
  {mother&&<div className="pk-today-portions"><strong>{copy("Today's portions","आज के भोजन","ଆଜିର ଭୋଜନ")}</strong><span>{paidToday} · {t("Paid")}</span><span>{qrToday} · {t("Pay later")}</span><span>{unpaidToday} · {copy("Unpaid planning","अवैतनिक योजना","ବକେୟା ଯୋଜନା")}</span></div>}
  {!mother&&workMetrics&&upcoming>0&&<a className="pk-partner-text-link" href="#scheduled-deliveries"><AppIcon name="calendar"/>{t("Scheduled deliveries")} · {upcoming} <span aria-hidden="true">›</span></a>}
  {highlights.length>0&&<details className="ops-updates"><summary>{t(mother?"Latest orders":"Latest deliveries")}</summary>
    {highlights.map(item=><a key={item.id} href={item.href} onClick={()=>openLocalSection(item.href)}>
      <strong>{item.reference} · <UiText text={item.status}/></strong>
      <small><UiDate value={item.scheduledFor}/> IST · <UiText text={item.action}/></small>
    </a>)}
  </details>}
  {income&&<section className="pk-partner-earnings" aria-label={t("Earnings")}>
    <div className="pk-earnings-main"><div><span>{t("Recorded earnings")} · 30d</span><strong>{incomeMoney(Number(income.totals.recorded))}</strong></div><AppIcon name="pay"/></div>
    <dl className="pk-earnings-balances">
      <div><dt>{t("Available for payout")}</dt><dd>{incomeMoney(Number(income.requestable))}</dd></div>
      <div><dt>{t("Pending payouts")}</dt><dd>{incomeMoney(Number(income.pendingPayout))}</dd></div>
    </dl>
    <details className="pk-earnings-more"><summary>{copy("More earnings details","कमाई का और विवरण","ଆୟର ଅଧିକ ବିବରଣୀ")}</summary><dl className="pk-earnings-balances">
      <div><dt>{copy("Potential · estimate","संभावित · अनुमान","ସମ୍ଭାବ୍ୟ · ଆକଳନ")}</dt><dd>{incomeMoney(Number(income.totals.futureEstimate))}</dd></div>
      <div><dt>{copy("Paid out · 30d","भुगतान · 30 दिन","ପ୍ରଦତ୍ତ · ୩୦ ଦିନ")}</dt><dd>{incomeMoney(Number(income.totals.payoutPaid))}</dd></div>
    </dl></details>
  </section>}
  <a className="pk-partner-text-link" href={mother?"#kitchen-income":"#rider-income"} onClick={()=>openLocalSection(mother?"#kitchen-income":"#rider-income")}><AppIcon name="pay"/>{t("Earnings")} · {t("Available for payout")} <span aria-hidden="true">›</span></a>
  </section>
    {mother&&<a className="pk-partner-menu-link pk-partner-text-link" href="#weekly-menu" onClick={()=>openLocalSection("#weekly-menu")}><AppIcon name="calendar"/>{t("Manage menu")} <span aria-hidden="true">›</span></a>}
  </>;
}
