"use client";

import Link from "next/link";
import {AppIcon} from "@/components/app-icon";
import {UiText,useUiLanguage} from "@/components/ui-language";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import type {AppRole} from "@/lib/app-navigation";

const ordersUrl="/customer/orders#order-history";
export const partnerOrdersUrls={MOTHER:"/mother/dashboard#incoming-orders",DELIVERY_AGENT:"/delivery/dashboard#delivery-jobs"} as const;
type PartnerRole=keyof typeof partnerOrdersUrls;

function revealOrderSection(target:HTMLElement){
  target.focus({preventScroll:true});
  target.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
}

// Partner sections are rendered only after loading their order data.
export function usePartnerOrdersAnchor(role:PartnerRole,ready:boolean){
  useEffect(()=>{
    if(!ready)return;
    const anchor=partnerOrdersUrls[role].split("#")[1];
    if(window.location.hash!=="#"+anchor)return;
    const target=document.getElementById(anchor);
    if(target)revealOrderSection(target);
  },[role,ready]);
}

// The shortcut lives outside page-specific shells so it works from every
// signed-in customer route, including the public service/help screens.
export function CustomerOrdersShortcut(){return <WorkspaceOrdersShortcut role="CUSTOMER"/>;}

export function WorkspaceOrdersShortcut({role}:{role:Exclude<AppRole,"ADMIN">}){
  const href=role==="CUSTOMER"?ordersUrl:partnerOrdersUrls[role];
  const [pathname,anchor]=href.split("#");
  const path=usePathname();
  const {t}=useUiLanguage();
  return <Link className="customer-orders-shortcut" href={href} prefetch={false}
    aria-label={t("Open active orders")} title={t("Open active orders")}
    onNavigate={event=>{
      if(path!==pathname)return;
      const target=document.getElementById(anchor);
      if(!target)return;
      // An identical Next.js URL/hash is a no-op. Explicitly return the
      // current workspace to its order section even on repeated taps.
      event.preventDefault();
      if(window.location.hash!=="#"+anchor)window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search+"#"+anchor);
      revealOrderSection(target);
    }}>
    <AppIcon name="orders"/><span><UiText text="Orders"/></span>
  </Link>;
}
