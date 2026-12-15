"use client";

import { useSelectedLayoutSegments } from "next/navigation";
import type { AppRole } from "@/lib/app-navigation";
import { AppBottomNavigation } from "@/components/app-bottom-navigation";
import { HeaderBrand } from "@/components/header-brand";
import { AccountMenu } from "@/components/account-menu";
import { LanguageSelector } from "@/components/ui-language";
import { AppNotificationLink } from "@/components/app-notification-link";

type Account = { name: string; role: AppRole };

export function AccountNavigation({ name, role }: Account) {
  return (
    <div className="account-navigation-shell">
      <header className="customer-app-header">
        <HeaderBrand compact />
        <div className="app-header-tools">
          <LanguageSelector />
          <AppNotificationLink />
          <AccountMenu name={name} role={role} />
        </div>
      </header>
      <AppBottomNavigation role={role} />
    </div>
  );
}

export function SignedInWebsite({ name, role, children }: Account & { children: React.ReactNode }) {
  // Protected routes already provide their own workspace or admin console.
  const [group] = useSelectedLayoutSegments();
  if (group === "(protected)") return children;

  return (
    <div className="role-app-shell">
      <AccountNavigation name={name} role={role} />
      {children}
    </div>
  );
}
