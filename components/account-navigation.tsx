"use client";

import {CustomerCartProvider} from "@/components/customer-cart-provider";
import {CustomerOrdersShortcut} from "@/components/customer-orders-shortcut";
import {AppBottomNavigation} from "@/components/app-bottom-navigation";
import { useEffect,useRef } from "react";
import { usePathname,useSelectedLayoutSegments } from "next/navigation";
import type { AppRole } from "@/lib/app-navigation";
import { WorkspaceControls } from "@/components/workspace-controls";

import { AppNotificationLink } from "@/components/app-notification-link";
import { AccountMenu } from "@/components/account-menu";
import { GoToTop } from "@/components/go-to-top";
import { PaustikHelp } from "@/components/paustik-help";

function customerHome(path:string,role:AppRole){return role==="CUSTOMER"&&path==="/customer/dashboard";}
export function WorkspaceUtilities({customer=false}:{customer?:boolean}){
  const path=usePathname();
  if(customer&&path==="/customer/dashboard")return null;
  return <div className="workspace-utilities"><GoToTop/><PaustikHelp/></div>;
}



type Account = { name: string; role: AppRole };

export function AccountNavigation({ name, role }: Account) {
  const home=customerHome(usePathname(),role);
  return (
    <div className={"account-navigation-shell"+(home?" customer-home-navigation":"")}>
      <header className="customer-app-header compact-app-row">
        <WorkspaceControls role={role}
          beforeMenu={<AppNotificationLink />}
          afterMenu={<AccountMenu name={name} role={role} />}
        />
      </header>
      {role==="CUSTOMER"&&<div className="customer-header-actions"><CustomerOrdersShortcut/></div>}
    </div>
  );
}

function CustomerHomeUtilities(){
  const row=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!row.current)return;
    const element=row.current;
    const measure=()=>document.documentElement.style.setProperty("--paustik-home-utility-height",element.getBoundingClientRect().height+"px");
    const observer=new ResizeObserver(measure);
    measure();observer.observe(element);
    return ()=>{observer.disconnect();document.documentElement.style.removeProperty("--paustik-home-utility-height");};
  },[]);
  return <div ref={row} className="customer-home-utility-row"><div className="workspace-utilities"><GoToTop/><PaustikHelp/></div></div>;
}

export function SignedInWebsite({ name, role, userId, children }: Account & { userId:string; children: React.ReactNode }) {
  // Protected routes already provide their own workspace or admin console.
  const path=usePathname();
  const [group] = useSelectedLayoutSegments();
  const wrap=(content:React.ReactNode)=>role==="CUSTOMER"?<CustomerCartProvider key={userId} userId={userId}>{content}{customerHome(path,role)&&<CustomerHomeUtilities/>}</CustomerCartProvider>:content;
  if (group === "(protected)") return wrap(children);

  return wrap(
    <div className="role-app-shell">
      <AccountNavigation name={name} role={role} />
      {children}
      {["/","/asap","/browse","/help","/scoofoo/app"].includes(path)&&role!=="ADMIN"&&<AppBottomNavigation role={role}/> }
    </div>
  );
}
