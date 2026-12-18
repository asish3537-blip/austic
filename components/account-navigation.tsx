"use client";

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


          <AppNotificationLink />
          <AccountMenu name={name} role={role} />
        </div>
      </header>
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
      {["/","/asap","/browse","/help","/scoofoo/app"].includes(path)&&role!=="ADMIN"&&<AppBottomNavigation role={role}/> }
    </div>
  );
}
