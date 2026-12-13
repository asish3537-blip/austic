"use client";

import Link from "next/link";
import {useState, useSyncExternalStore} from "react";
import {AppIcon} from "@/components/app-icon";
import {UiText, useUiLanguage} from "@/components/ui-language";

import {PartnerHighlights} from "@/components/partner-highlights";

function subscribeReminder(callback:()=>void){window.addEventListener("paustik-kitchen-reminder",callback);window.addEventListener("storage",callback);return()=>{window.removeEventListener("paustik-kitchen-reminder",callback);window.removeEventListener("storage",callback);};}

export function MotherLicenceReminder({kitchenId,hasFssai,fssaiReview}:{kitchenId:string;hasFssai:boolean;fssaiReview:string|null}){
  const {t}=useUiLanguage();
  const [dismissedKey,setDismissedKey]=useState("");
  const pending=fssaiReview==="PENDING";
  const storageKey="paustik-licence-reminder:"+kitchenId+":"+(fssaiReview??"missing");
  const dismissed=useSyncExternalStore(subscribeReminder,()=>{try{return localStorage.getItem(storageKey)==="dismissed";}catch{return false;}},()=>false);
  if(dismissed||dismissedKey===storageKey||(!pending&&(hasFssai||fssaiReview==="APPROVED")))return null;
  return <aside className="mother-licence-reminder" aria-label={t("FSSAI food registration & licence")}>
    <span className="mother-reminder-icon"><AppIcon name="orders"/></span>
    <div><strong><UiText text={pending?"FSSAI document under review":"Start with your FSSAI registration"}/></strong><p><UiText text={pending?"Your certificate is uploaded. Check its review status or contact support.":"Need a food licence? Follow the Mother Kitchen guide, apply on FoSCoS and upload your certificate."}/></p><div className="mother-reminder-links">{!pending&&<a href="https://foscos.fssai.gov.in/" target="_blank" rel="noopener noreferrer"><UiText text="Apply on FoSCoS"/> ↗</a>}<Link href={pending?"/mother/quality?type=FSSAI":"/mother-guide"}><UiText text={pending?"Check FSSAI & inspection status":"Start your Mother Kitchen"}/> →</Link>{!pending&&<Link href="/mother/quality?type=FSSAI"><UiText text="Upload your certificate"/> →</Link>}</div></div>
    <button type="button" aria-label={t("Dismiss reminder")} onClick={()=>{setDismissedKey(storageKey);try{localStorage.setItem(storageKey,"dismissed");}catch{}window.dispatchEvent(new Event("paustik-kitchen-reminder"));}}>×</button>
  </aside>;
}

export function MotherDashboardWelcome({kitchenName,onAddMeal}:{kitchenName:string;onAddMeal:(special:boolean)=>void}){
  const {t}=useUiLanguage();
  return <section className="mother-welcome">
    <h1 className="partner-kitchen-name">{kitchenName}</h1>
    <PartnerHighlights heading={t("Your Mother Kitchen")} features={[
      { label: "Add a meal", icon: "meal", image: "/assets/paustik-kitchen-poster-v2.webp",
        title: "Plan your menu", body: "Set the date, portions and price for your next meal.", action: () => onAddMeal(false) },
      { label: "One-day special", icon: "menu", image: "/assets/home-regional.avif",
        title: "Something special, whenever you can.", body: "List a one-day special on the days you choose to cook.", action: () => onAddMeal(true) },
      { label: "Homemade products", icon: "shop", image: "/assets/paustik-homemade-poster-v2.webp",
        title: "Made at home. Shared nearby.", body: "Turn your sattu, sweets and pickles into a homemade food shop.", href: "/mother/marketplace?add=product#product-editor" },
      { label: "Incoming orders", icon: "orders", image: "/assets/home-meal-plans-v2.webp",
        title: "Prepare your orders", body: "Confirm orders and mark packed meals ready for pickup.", href: "#incoming-orders" },
    ]}/>
    <nav className="mother-welcome-tools" aria-label={t("Kitchen tools")}><a href="#scheduled-menu"><UiText text="Scheduled meals"/> →</a><a href="#incoming-orders"><UiText text="Incoming orders"/> →</a><Link href="/help"><UiText text="Help & support"/> →</Link></nav>
  </section>;
}
