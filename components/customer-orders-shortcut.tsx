"use client";

import Link from "next/link";
import {AppIcon} from "@/components/app-icon";
import {UiText,useUiLanguage} from "@/components/ui-language";
import { usePathname } from "next/navigation";

const ordersUrl="/customer/orders#order-history";

// The shortcut lives outside page-specific shells so it works from every
// signed-in customer route, including the public service/help screens.
export function CustomerOrdersShortcut(){
  const path=usePathname();
  const {t}=useUiLanguage();
  return <Link className="customer-orders-shortcut" href={ordersUrl} prefetch={false}
    aria-label={t("Open active orders")} title={t("Open active orders")}
    onNavigate={event=>{
      if(path!=="/customer/orders")return;
      const target=document.getElementById("order-history");
      if(!target)return;
      // An identical Next.js URL/hash is a no-op. Explicitly return the
      // customer to the active-order section even on repeated taps.
      event.preventDefault();
      if(window.location.hash!=="#order-history")window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search+"#order-history");
      target.focus({preventScroll:true});
      target.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
    }}>
    <AppIcon name="orders"/><span><UiText text="Orders"/></span>
  </Link>;
}
