"use client";

import {CustomerCartButton,CustomerCartProvider} from "@/components/customer-cart-provider";
import {CustomerOrdersShortcut} from "@/components/customer-orders-shortcut";
import {AppBottomNavigation} from "@/components/app-bottom-navigation";
import { usePathname,useSelectedLayoutSegments } from "next/navigation";
import type { AppRole } from "@/lib/app-navigation";
import { WorkspaceControls } from "@/components/workspace-controls";

import { AppNotificationLink } from "@/components/app-notification-link";
import { AccountMenu } from "@/components/account-menu";



type Account = { name: string; role: AppRole };

export function AccountNavigation({ name, role }: Account) {
  return (
    <div className="account-navigation-shell">
      <header className="customer-app-header compact-app-row">
        <WorkspaceControls role={role} />
        <div className="app-header-tools">


          {role==="CUSTOMER"&&<CustomerCartButton/>}
          <AppNotificationLink />
          <AccountMenu name={name} role={role} />
        </div>
      </header>
    </div>
  );
}

export function SignedInWebsite({ name, role, userId, children }: Account & { userId:string; children: React.ReactNode }) {
  // Protected routes already provide their own workspace or admin console.
  const path=usePathname();
  const [group] = useSelectedLayoutSegments();
  const wrap=(content:React.ReactNode)=>role==="CUSTOMER"?<CustomerCartProvider key={userId} userId={userId}>{content}<CustomerOrdersShortcut/></CustomerCartProvider>:content;
  if (group === "(protected)") return wrap(children);

  return wrap(
    <div className="role-app-shell">
      <AccountNavigation name={name} role={role} />
      {children}
      {["/","/asap","/browse","/help","/scoofoo/app"].includes(path)&&role!=="ADMIN"&&<AppBottomNavigation role={role}/> }
    </div>
  );
}
