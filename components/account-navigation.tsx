"use client";

import {AppBottomNavigation} from "@/components/app-bottom-navigation";
import { usePathname,useSelectedLayoutSegments } from "next/navigation";
import type { AppRole } from "@/lib/app-navigation";
import { WorkspaceControls } from "@/components/workspace-controls";
import { HeaderBrand } from "@/components/header-brand";
import { AccountMenu } from "@/components/account-menu";
import { LanguageSelector } from "@/components/ui-language";
import { AppNotificationLink } from "@/components/app-notification-link";

type Account = { name: string; role: AppRole };

export function AccountNavigation({ name, role }: Account) {
  return (
    <div className="account-navigation-shell">
      <header className="customer-app-header">
        <HeaderBrand compact rider={role==="DELIVERY_AGENT"}/>
        <div className="app-header-tools">
          <LanguageSelector />
          <AppNotificationLink />
          <AccountMenu name={name} role={role} />
        </div>
      </header>
      <WorkspaceControls role={role} />
    </div>
  );
}

export function SignedInWebsite({ name, role, children }: Account & { children: React.ReactNode }) {
  // Protected routes already provide their own workspace or admin console.
  const path=usePathname();
  const [group] = useSelectedLayoutSegments();
  if (group === "(protected)") return children;

  return (
    <div className="role-app-shell">
      <AccountNavigation name={name} role={role} />
      {children}
      {["/asap","/scoofoo/app"].includes(path)&&role!=="ADMIN"&&<AppBottomNavigation role={role}/> }
    </div>
  );
}
