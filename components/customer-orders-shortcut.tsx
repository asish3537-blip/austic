"use client";

import {CustomerCartButton} from "./customer-cart-provider";
import {NotificationCenter} from "@/components/notification-center";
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
export function CustomerOrdersShortcut(){return <div className="customer-quick-tools"><WorkspaceOrdersShortcut role="CUSTOMER"/><CustomerCartButton/></div>;}

export function WorkspaceOrdersShortcut({role}:{role:Exclude<AppRole,"ADMIN">}){
  return <NotificationCenter ordersOnly initialView="active" fallbackOrdersHref={role==="CUSTOMER"?ordersUrl:partnerOrdersUrls[role]} key={role}/>;
}
