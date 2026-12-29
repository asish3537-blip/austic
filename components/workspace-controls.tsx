"use client";

import "./order-choice.css";
import styles from "./header-language.module.css";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useRef, useState, type ReactNode } from "react";
import { AppIcon } from "@/components/app-icon";

import {HeaderBrand} from "@/components/header-brand";
import { LanguageSelector, UiText, useUiLanguage } from "@/components/ui-language";
import { activeNavigationIndex, appNavigation, type AppRole } from "@/lib/app-navigation";

export function WorkspaceControls({ role, beforeMenu, afterMenu }: { role: AppRole; beforeMenu?:ReactNode; afterMenu?:ReactNode }) {
  const { t,language } = useUiLanguage();
  const pathname = usePathname();
  const search=useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLDialogElement>(null);

  const menuTitle = useId();

  const [menuOpen, setMenuOpen] = useState(false);

  function openMenu() {
    menu.current?.showModal();
    setMenuOpen(true);
  }
  const active = activeNavigationIndex(role, pathname);
  return (
    <div className="workspace-controls">
      <HeaderBrand compact mother={role==="MOTHER"} rider={role==="DELIVERY_AGENT"}/>
      {role === "CUSTOMER" && pathname!=="/customer/dashboard" && <>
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
        </form><Link className="quick-search-filters" href="/customer/dashboard#menu-more-filters" onClick={()=>{search.current?.close();const filters=document.getElementById("menu-more-filters");if(filters instanceof HTMLDetailsElement){filters.open=true;filters.scrollIntoView({block:"nearest"});}}}>{t("More filters")} →</Link></dialog>
      </>}
      <div className={styles.picker} data-language-code={language==="or"?"OD":language.toUpperCase()}><LanguageSelector/></div>
      <div className="app-header-tools">
      {beforeMenu}
      <button type="button" aria-label={t("Menu")} className="workspace-control workspace-menu-trigger" onClick={openMenu} aria-expanded={menuOpen} aria-haspopup="dialog">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
        <span><UiText text="Menu"/></span>
      </button>
      {afterMenu}
      </div>
      <dialog ref={menu} className="workspace-panel workspace-menu-panel" aria-labelledby={menuTitle} onClose={() => setMenuOpen(false)}>
        <header><h2 id={menuTitle}>{role==="DELIVERY_AGENT"?"ASAP Delivery":role==="MOTHER"?"Paustik Kitchen":"Paustik"}</h2><button type="button" autoFocus onClick={() => menu.current?.close()}><UiText text="Close"/></button></header>
        <nav aria-label={t("App menu")}>

          {role==="CUSTOMER"&&<div className="pk-menu-tiles">
            {[
              ["/customer/dashboard?mode=once#customer-discover","Order food","Single order",0],
              ["/customer/dashboard?mode=subscription#customer-discover","Meal plans","7-day menu",2],
              ["/customer/marketplace","Paustik Pantry","Pickles, snacks & packaged foods",3],
            ].map(([href,title,detail,art])=><Link key={href} href={String(href)} onClick={()=>menu.current?.close()}>
              <span aria-hidden="true" className={"pantry-art art-"+art}/>
              <span><strong>{t(String(title))}</strong><small>{t(String(detail))}</small></span>
              <span aria-hidden="true">›</span>
            </Link>)}
          </div>}
          {appNavigation[role].slice(0,-1).map((item, index) => role==="CUSTOMER"&&item.href==="/customer/marketplace"?null:<Link key={item.href} href={item.href} aria-current={active === index ? "page" : undefined} onClick={() => menu.current?.close()}>
            <AppIcon name={item.icon}/><UiText text={role==="CUSTOMER"&&item.label==="Orders"?"My orders":item.label}/>
          </Link>)}
          {role!=="ADMIN"&&<Link href={role==="DELIVERY_AGENT"?"/delivery/dashboard#school-deliveries":"/asap"} onClick={()=>menu.current?.close()}><AppIcon name={role==="DELIVERY_AGENT"?"school":"jobs"}/><UiText text={role==="DELIVERY_AGENT"?"SCOFOO · School pickups":"ASAP Delivery"}/></Link>}
          {role!=="DELIVERY_AGENT"&&<Link href="/help" onClick={()=>menu.current?.close()}><AppIcon name="help"/><UiText text="Help & support"/></Link>}
          {role==="CUSTOMER" && <Link href="/app-demo" onClick={()=>menu.current?.close()}><AppIcon name="meal"/><UiText text="Practice"/></Link>}
          {role!=="ADMIN" && <Link href="/account/workspaces" onClick={()=>menu.current?.close()}><AppIcon name="jobs"/><UiText text={role==="CUSTOMER"?"Earn with Paustik":"Switch role"}/></Link>}
          <Link href="/" aria-current={pathname==="/"?"page":undefined} onClick={()=>menu.current?.close()}><AppIcon name="globe"/><UiText text="Website"/></Link>
        </nav>

      </dialog>
    </div>
  );
}
