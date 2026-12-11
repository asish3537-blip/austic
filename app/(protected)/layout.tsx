import {AsapBrandLink} from "@/components/asap-delivery-brand";
import { requireAuthenticatedUser, roleHome } from "@/lib/auth";
import { HeaderBrand } from "@/components/header-brand";
import { AccountMenu } from "@/components/account-menu";
import { LanguageSelector } from "@/components/ui-language";
import { AppBottomNavigation } from "@/components/app-bottom-navigation";
import { AppNotificationLink } from "@/components/app-notification-link";
import { HeroFoodVideo } from "@/components/hero-food-video";
import "./workspace-video.css";

export default async function ProtectedLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await requireAuthenticatedUser();
  if (user.role === "ADMIN") return <>{children}<AppBottomNavigation role="ADMIN" /></>;

  return (
    <div className={`customer-app-shell role-app-shell workspace-video-scene role-${user.role.toLowerCase()}`}>
      <header className="customer-app-header">
        <HeaderBrand homeHref={roleHome(user)} compact />
        <div className="app-header-tools">
          {["CUSTOMER", "MOTHER", "DELIVERY_AGENT"].includes(user.role) && <AsapBrandLink rider={user.role === "DELIVERY_AGENT"}/>}
          <LanguageSelector />
          <AppNotificationLink />
          <AccountMenu name={user.name} role={user.role} />
        </div>
      </header>
      <AppBottomNavigation role={user.role} />
      <div className="workspace-video-media">
        <HeroFoodVideo />
      </div>
      {children}
    </div>
  );
}
