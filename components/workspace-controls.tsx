"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useRef, useState } from "react";
import { AppIcon } from "@/components/app-icon";
import { CustomerOrderTime } from "@/components/customer-order-time";
import { UiText, useUiLanguage } from "@/components/ui-language";
import { activeNavigationIndex, appNavigation, type AppRole } from "@/lib/app-navigation";

type Delivery = { id: string; title: string; status: string; scheduledFor?: string; href: string };
type DeliveryState = { loading: true } | { deliveries: Delivery[] } | { failed: true };

export function WorkspaceControls({ role }: { role: AppRole }) {
  const { t } = useUiLanguage();
  const pathname = usePathname();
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
  async function loadDeliveries() {
    setState({ loading: true });
    try {
      const response = await fetch("/api/customer/active-deliveries", { cache: "no-store" });
      if (!response.ok) throw new Error("Delivery status unavailable");
      const data: { deliveries: Delivery[] } = await response.json();
      setState({ deliveries: data.deliveries });
    } catch {
      setState({ failed: true });
    }
  }
  function openDelivery() {
    delivery.current?.showModal();
    setDeliveryOpen(true);
    void loadDeliveries();
  }

  const active = activeNavigationIndex(role, pathname);
  return (
    <div className="workspace-controls">
      <button type="button" className="workspace-control workspace-menu-trigger" onClick={openMenu} aria-expanded={menuOpen} aria-haspopup="dialog">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
        <UiText text="Expand menu"/>
      </button>
      {role === "CUSTOMER" && <>
        <form className="workspace-search" action="/customer/dashboard#customer-discover" role="search">
          <input type="search" name="q" maxLength={100} aria-label={t("Search kitchens or meals")} placeholder={t("Search kitchens or meals")}/>
          <button type="submit" aria-label={t("Search")}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg>
          </button>
        </form>
        <button type="button" className="workspace-control workspace-delivery-trigger" onClick={openDelivery} aria-expanded={deliveryOpen} aria-haspopup="dialog">
          <AppIcon name="jobs"/><UiText text="Deliveries"/>
        </button>
      </>}
      <dialog ref={menu} className="workspace-panel workspace-menu-panel" aria-labelledby={menuTitle} onClose={() => setMenuOpen(false)}>
        <header><h2 id={menuTitle}>Paustik</h2><button type="button" autoFocus onClick={() => menu.current?.close()}><UiText text="Close"/></button></header>
        <nav aria-label={t("App menu")}>
          {appNavigation[role].map((item, index) => <Link key={item.href} href={item.href} aria-current={active === index ? "page" : undefined} onClick={() => menu.current?.close()}>
            <AppIcon name={item.icon}/><UiText text={item.label}/>
          </Link>)}
        </nav>
      </dialog>
      {role === "CUSTOMER" && <dialog ref={delivery} className="workspace-panel workspace-delivery-panel" aria-labelledby={deliveryTitle} onClose={() => setDeliveryOpen(false)}>
        <header><h2 id={deliveryTitle}><UiText text="Your deliveries"/></h2><button type="button" autoFocus onClick={() => delivery.current?.close()}><UiText text="Close"/></button></header>
        {"loading" in state ? <p role="status"><UiText text="Checking deliveries…"/></p> :
          "failed" in state ? <div role="status"><p><UiText text="Delivery details could not load."/></p><button type="button" className="button" onClick={() => void loadDeliveries()}><UiText text="Retry"/></button></div> :
          state.deliveries.length ? <ul className="workspace-delivery-list">{state.deliveries.map(item => <li key={item.id}>
            <Link href={item.href} onClick={() => delivery.current?.close()}>{item.title}</Link>
            <p><UiText text={item.status.toLowerCase().replaceAll("_", " ")}/></p>
            {item.scheduledFor ? <CustomerOrderTime scheduledFor={item.scheduledFor}/> : <p><UiText text="Arrival time is not available yet."/></p>}
          </li>)}</ul> :
          <p role="status"><UiText text="No active meal, product, or ASAP deliveries."/></p>}
        <footer><Link href="/customer/orders" onClick={() => delivery.current?.close()}><UiText text="Orders & history"/> →</Link>
        <Link href="/asap" onClick={() => delivery.current?.close()}><UiText text="ASAP Delivery"/> →</Link></footer>
      </dialog>}
    </div>
  );
}
