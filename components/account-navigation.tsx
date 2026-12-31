"use client";

import {CustomerCartProvider} from "@/components/customer-cart-provider";
import {CustomerOrdersShortcut,WorkspaceOrdersShortcut} from "@/components/customer-orders-shortcut";
import Link from "next/link";
import {AppIcon} from "@/components/app-icon";
import {useUiLanguage} from "@/components/ui-language";
import {AppBottomNavigation,WorkspaceDockProvider,WorkspaceDockTriggerSlot} from "@/components/app-bottom-navigation";
import { useEffect,useRef } from "react";
import { usePathname,useSelectedLayoutSegments } from "next/navigation";
import type { AppRole } from "@/lib/app-navigation";
import { WorkspaceControls } from "@/components/workspace-controls";

import { AppNotificationLink } from "@/components/app-notification-link";
import { AccountMenu } from "@/components/account-menu";
import { GoToTop } from "@/components/go-to-top";
import { PaustikHelp } from "@/components/paustik-help";
import { OrderRecipient } from "@/components/order-greeting";

function customerHome(path:string,role:AppRole){return role==="CUSTOMER"&&path==="/customer/dashboard";}
export function WorkspaceUtilities(){
  return <div className="workspace-utilities"><GoToTop/><PaustikHelp/></div>;
}



type Account = { name: string; role: AppRole };

export function AccountNavigation({ name, role }: Account) {
  const home=customerHome(usePathname(),role);
  return (
    <div className={"account-navigation-shell"+(home?" customer-home-navigation":"")}>
      <header className="customer-app-header compact-app-row" data-notification-placement={role==="ADMIN"?"header":"dock"}>
        <WorkspaceControls role={role}
          beforeMenu={role==="ADMIN"?<AppNotificationLink />:undefined}
          afterMenu={<AccountMenu name={name} role={role} />}
        />
      </header>
    </div>
  );
}

function WorkspaceUtilityRow({role}:{role:AppRole}){
  const {t}=useUiLanguage();
  const row=useRef<HTMLDivElement>(null);
  const path=usePathname();
  const home={CUSTOMER:"/customer/dashboard",MOTHER:"/mother/dashboard",DELIVERY_AGENT:"/delivery/dashboard",ADMIN:"/admin/paustik-admin"}[role];
  const asap=role==="DELIVERY_AGENT"?"/delivery/dashboard#asap-deliveries":role==="MOTHER"?"/mother/dashboard#kitchen-delivery-management":"/asap";
  function openPartnerShortcut(id:string){
    const target=document.getElementById(id);
    for(let group=target?.closest<HTMLDetailsElement>("details");group;group=group.parentElement?.closest<HTMLDetailsElement>("details")??null)group.open=true;
  }
  useEffect(()=>{
    if(!row.current)return;
    const element=row.current;
    const measure=()=>document.documentElement.style.setProperty("--paustik-home-utility-height",element.getBoundingClientRect().height+"px");
    const observer=new ResizeObserver(measure);
    measure();observer.observe(element);
    return ()=>{observer.disconnect();document.documentElement.style.removeProperty("--paustik-home-utility-height");};
  },[]);
  return <div ref={row} className="workspace-utility-row" data-role={role} role="group" aria-label={t("Quick actions")}>
    <Link className="utility-role-link utility-home" href={home} aria-current={path===home?"page":undefined} aria-label={t("Home")}><AppIcon name="home"/><span className="footer-nav-label">{t("Home")}</span></Link>
    {role!=="ADMIN"&&<Link className="utility-role-link utility-asap" href={asap} onClick={()=>role==="MOTHER"&&openPartnerShortcut("kitchen-delivery-management")} aria-current={path==="/asap"?"page":undefined} aria-label={t("ASAP Delivery")}><AppIcon name="jobs"/><span className="footer-nav-label">ASAP</span></Link>}
    <div className="utility-orders">{role==="CUSTOMER"?<CustomerOrdersShortcut/>:role==="ADMIN"?<Link className="utility-role-link" href="/admin/orders" aria-current={path==="/admin/orders"?"page":undefined} aria-label={t("Orders")}><AppIcon name="orders"/><span className="footer-nav-label">{t("Orders")}</span></Link>:<WorkspaceOrdersShortcut role={role}/>}
    {role==="MOTHER"&&<Link className="utility-role-link utility-partner-shortcut" href="/mother/dashboard#weekly-menu" onClick={()=>openPartnerShortcut("weekly-menu")} aria-label={t("Weekly menu")}><AppIcon name="calendar"/><span className="footer-nav-label">{t("Weekly")}</span></Link>}
    {role==="DELIVERY_AGENT"&&<Link className="utility-role-link utility-partner-shortcut" href="/delivery/dashboard#delivery-route" aria-label={t("Assigned deliveries")}><AppIcon name="route"/><span className="footer-nav-label">{t("Route")}</span></Link>}<WorkspaceDockTriggerSlot/></div>
    <div className="utility-help">{role!=="ADMIN"&&<AppNotificationLink placement="dock"/>}<PaustikHelp footer/></div>
    <div className="utility-scroll"><GoToTop revealOnScroll/></div>
  </div>;
}

export function SignedInWebsite({ name, role, userId, children }: Account & { userId:string; children: React.ReactNode }) {
  // Protected routes already provide their own workspace or admin console.
  const path=usePathname();
  const [group] = useSelectedLayoutSegments();
  const wrap=(content:React.ReactNode)=><OrderRecipient name={name}><WorkspaceDockProvider>{role==="CUSTOMER"?<CustomerCartProvider key={userId} userId={userId}>{content}<WorkspaceUtilityRow role={role}/></CustomerCartProvider>:<>{content}<WorkspaceUtilityRow role={role}/></>}</WorkspaceDockProvider></OrderRecipient>;
  if (group === "(protected)") return wrap(children);

  return wrap(
    <div className="role-app-shell">
      <AccountNavigation name={name} role={role} />
      {children}
      {["/","/asap","/browse","/help","/scoofoo/app"].includes(path)&&role!=="ADMIN"&&<AppBottomNavigation role={role}/> }
    </div>
  );
}
