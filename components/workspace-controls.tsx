"use client";

import styles from "./header-language.module.css";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { AppIcon } from "@/components/app-icon";
import { CustomerOrderTime } from "@/components/customer-order-time";
import {NotificationCenter} from "@/components/notification-center";
import {HeaderBrand} from "@/components/header-brand";
import { LanguageSelector, UiText, useUiLanguage } from "@/components/ui-language";
import { activeNavigationIndex, appNavigation, type AppRole } from "@/lib/app-navigation";

type Delivery = { id: string; title: string; status: string; scheduledFor?: string; href: string };
type DeliveryState = { loading: true } | { deliveries: Delivery[] } | { failed: true };

export function WorkspaceControls({ role }: { role: AppRole }) {
  const { t } = useUiLanguage();
  const pathname = usePathname();
  const search=useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const delivery = useRef<HTMLDialogElement>(null);
  const menuTitle = useId();
  const deliveryTitle = useId();
  const [menuOpen, setMenuOpen] = useState(false);
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [state, setState] = useState<DeliveryState>({ loading: true });

  function openMenu() {
    menu.current?.showModal();
    setMenuOpen(true);
  }
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!deliveryOpen) return;
    const controller = new AbortController();
    let loading = false;
    async function load() {
      if (loading || document.visibilityState === "hidden") return;
      loading = true;
      try {
        const response = await fetch("/api/customer/active-deliveries", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("Delivery status unavailable");
        const data: { deliveries: Delivery[] } = await response.json();
        if (!controller.signal.aborted) setState({ deliveries: data.deliveries });
      } catch {
        if (!controller.signal.aborted) setState(current => "deliveries" in current ? current : { failed: true });
      } finally {
        loading = false;
      }
    }
    void load();
    const timer = window.setInterval(() => void load(), 25_000);
    const onVisibility = () => void load();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [deliveryOpen, refresh]);

  function openDelivery() {
    setState({ loading: true });
    delivery.current?.showModal();
    setDeliveryOpen(true);
  }

  const active = activeNavigationIndex(role, pathname);
  return (
    <div className="workspace-controls">
      <HeaderBrand compact mother={role==="MOTHER"} rider={role==="DELIVERY_AGENT"}/>
      {role === "CUSTOMER" && <>
        <button type="button" className="quick-search-trigger" aria-label={t("Search kitchens or meals")} aria-haspopup="dialog" onClick={()=>search.current?.showModal()}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg>
        </button>
        <dialog className="workspace-panel quick-search-panel" ref={search} aria-label={t("Search kitchens or meals")}>
        <header><h2>{t("Search")}</h2><button type="button" onClick={()=>search.current?.close()}>{t("Close")}</button></header>
        <form className="workspace-search" action="/customer/dashboard#customer-discover" role="search">
          <input autoFocus type="search" name="q" maxLength={100} aria-label={t("Search kitchens or meals")} placeholder={t("Search kitchens or meals")}/>
          <button type="submit" aria-label={t("Search")}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg>
          </button>
        </form></dialog>
      </>}
      <div className={styles.picker}><LanguageSelector/></div>
      <button type="button" aria-label={t("Menu")} className="workspace-control workspace-menu-trigger" onClick={openMenu} aria-expanded={menuOpen} aria-haspopup="dialog">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
        <span><UiText text="Menu"/></span>
      </button>
      <dialog ref={menu} className="workspace-panel workspace-menu-panel" aria-labelledby={menuTitle} onClose={() => setMenuOpen(false)}>
        <header><h2 id={menuTitle}>{role==="DELIVERY_AGENT"?"ASAP Delivery":role==="MOTHER"?"Paustik Kitchen":"Paustik"}</h2><button type="button" autoFocus onClick={() => menu.current?.close()}><UiText text="Close"/></button></header>
        <nav aria-label={t("App menu")}>
          {role==="CUSTOMER"&&<button type="button" className="drawer-deliveries" onClick={()=>{menu.current?.close();openDelivery()}} aria-expanded={deliveryOpen} aria-haspopup="dialog"><AppIcon name="jobs"/><UiText text="Deliveries"/></button>}
          <NotificationCenter iconOnly onNavigate={()=>menu.current?.close()}/>
          {appNavigation[role].slice(0,-1).map((item, index) => <Link key={item.href} href={item.href} aria-current={active === index ? "page" : undefined} onClick={() => menu.current?.close()}>
            <AppIcon name={item.icon}/><UiText text={item.label}/>
          </Link>)}
          {role!=="ADMIN"&&<Link href={role==="DELIVERY_AGENT"?"/delivery/dashboard#school-deliveries":"/asap"} onClick={()=>menu.current?.close()}><AppIcon name={role==="DELIVERY_AGENT"?"school":"jobs"}/>{role==="DELIVERY_AGENT"?"ScooFoo · School pickups":"ASAP Delivery"}</Link>}
          {role!=="DELIVERY_AGENT"&&<Link href="/help" onClick={()=>menu.current?.close()}><AppIcon name="help"/><UiText text="Help & support"/></Link>}
          <Link href="/" aria-current={pathname==="/"?"page":undefined} onClick={()=>menu.current?.close()}><AppIcon name="globe"/><UiText text="Website"/></Link>
        </nav>

      </dialog>
      {role === "CUSTOMER" && <dialog ref={delivery} className="workspace-panel workspace-delivery-panel" aria-labelledby={deliveryTitle} onClose={() => setDeliveryOpen(false)}>
        <header><h2 id={deliveryTitle}><UiText text="Your deliveries"/></h2><button type="button" autoFocus onClick={() => delivery.current?.close()}><UiText text="Close"/></button></header>
        {"loading" in state ? <p role="status"><UiText text="Checking deliveries…"/></p> :
          "failed" in state ? <div role="status"><p><UiText text="Delivery details could not load."/></p><button type="button" className="button" onClick={() => setRefresh(value => value + 1)}><UiText text="Retry"/></button></div> :
          state.deliveries.length ? <ul className="workspace-delivery-list">{state.deliveries.map(item => <li key={item.id}>
            <span className="workspace-delivery-title">{item.title}</span>
            <p><UiText text={item.status.toLowerCase().replaceAll("_", " ")}/></p>
            {item.scheduledFor ? <CustomerOrderTime scheduledFor={item.scheduledFor}/> : <p><UiText text="Arrival time is not available yet."/></p>}
            <Link href={item.href} onClick={() => delivery.current?.close()}><UiText text="View details"/> →</Link>
          </li>)}</ul> :
          <p role="status"><UiText text="No active deliveries. Your meal, product and ASAP orders will appear here after booking."/></p>}
        <footer><Link href="/customer/orders" onClick={() => delivery.current?.close()}><UiText text="Orders & history"/> →</Link>
        <Link href="/asap" onClick={() => delivery.current?.close()}><UiText text="ASAP Delivery"/> →</Link></footer>
      </dialog>}
    </div>
  );
}
