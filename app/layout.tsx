import "leaflet/dist/leaflet.css";
import {FirstOpen} from "@/components/invite-coins";
import {DailyCoinReward} from "@/components/daily-coin-reward";
import {rewardsEnabled} from "@/lib/coin-rewards-policy";
import {GuestWebsiteChrome} from "@/components/guest-website-chrome";
import {cookies} from "next/headers";
import {SearchVoice} from "@/components/search-voice";
import { getCurrentUser } from "@/lib/auth";
import { SignedInWebsite, WorkspaceUtilities } from "@/components/account-navigation";
import "./scoofoo.css";
import {SessionView} from "@/components/session-view";
import { UiText } from "@/components/ui-language";
import type { Metadata, Viewport } from "next";
import {HeaderBrand} from "@/components/header-brand";
import {SiteNavigation,OpenServiceApp} from "@/components/site-navigation";
import {GrowthTracker} from "@/components/growth-tracker";
import { PwaRuntime } from "@/components/pwa-runtime";
import {AppDownloadPrompt} from "@/components/app-download-prompt";

import { MobileNavigation } from "@/components/mobile-navigation";
import { LanguageProvider, LanguageSelector } from "@/components/ui-language";
import "./globals.css";
import "./app-demo.css";
import "./app-review.css";
import "./bottom-navigation.css";
import "./install.css";
import "./simple.css";
import "./brand-theme.css";
import "./admin-console.css";
import "./pilot-ui.css";
import "./app-workspace.css";
import "./notifications-maps.css";
import "./journey-branding.css";
import "./food-marketplace.css";
import "./customer-home.css";
import "./voice-help.css";
import "./editorial-home.css";
import "./pilot-refresh.css";
import "./action-first.css";
import "./website-alignment.css";
import "./customer-entry.css";
import "./public-info.css";
import "./public-pilot.css";
import "./mother-welcome.css";
import "./dashboard-refinements.css";
import "./usability-refresh.css";
import "./paustik-type.css";
import "./duo-preview.css";
import "./product-photos.css";
import "./checkout-offers.css";
import "./kitchen-shop-story.css";
import "./customer-storefront.css";
import "./meal-flow-refresh.css";
import "./download-prompt.css";
import "./home-entry-refresh.css";
import "./paustik-dark.css";
import "./auth-experience.css";
import "./asap-brand.css";
import "./mobile-market.css";
import "./app-surface.css";
import "./premium-glass.css";
import "./asap-service.css";
import "./community-join.css";
import "./notification-glass.css";
import "./workspace-design.css";
import "./workspace-system.css";
import "./customer-highlights.css";
import "./paustik-shared-glass.css";
import "./customer-active-orders.css";
import "./notification-contrast.css";
import "./account-menu-glass.css";
import "./kitchen-order-glass.css";
import "./partner-work-highlights.css";
import "./customer-discovery-priority.css";
import "./compact-kitchen-cards.css";
import "./customer-home-responsive.css";
import "./account-entry.css";
import "./menu-first-home.css";
import "./premium-workspace-refresh.css";
import "./compact-footer.css";
import "./responsive-workspace-ui.css";
import "./workspace-home-refinement.css";
import "./mobile-glass-fit.css";
import "./workspace-postcards.css";
import "./mother-demand-notices.css";
import "./customer-dashboard-polish.css";
import "./minimal-notifications.css";
import "./partner-dashboard-polish.css";
import {HeaderAccountLink} from "@/components/header-account-link";

export const metadata: Metadata = {
  metadataBase: new URL("https://paustik.in"),
  title: {
    default: "Paustik — Purity. Hygiene. Delivered.",
    template: "%s | Paustik",
  },
  description: "Discover home-style food from nearby mother-led kitchens and check delivery availability for your address.",
  icons: {
    icon: [{ url: "/icons/pausstik-app-192.png?v=6", type: "image/png", sizes: "192x192" }],
    shortcut: "/icons/pausstik-app-192.png?v=6",
    apple: [{ url: "/icons/pausstik-apple-touch-180.png?v=6", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Paustik", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#b52c2e",
  colorScheme: "only light",
  viewportFit: "cover",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const store = (await cookies()).get("__Host-paustik-store")?.value === "phonepe";
  const user = await getCurrentUser();
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <LanguageProvider>
        <SessionView identity={user?[user.id,user.role,user.status].join(":"):null}>
        {process.env.PAUSTIK_LOCAL_PILOT==="true"&&<aside className="local-pilot-banner">LOCAL TEST ENVIRONMENT · Sample accounts and test wallet only · No real payments or physical deliveries</aside>}
        <PwaRuntime />
        {rewardsEnabled()&&process.env.PAUSTIK_INVITES_DISABLED!=="true"&&<FirstOpen identity={user?.status==="ACTIVE"&&user.role==="CUSTOMER"?user.id:undefined}/>}
        {rewardsEnabled()&&user?.status==="ACTIVE"&&["CUSTOMER","MOTHER","DELIVERY_AGENT"].includes(user.role)&&<DailyCoinReward identity={user.id}/>}
        <GrowthTracker />
        <span id="paustik-page-top" tabIndex={-1}/>
        {!store && user?.role === "CUSTOMER" && user.status === "ACTIVE" && <AppDownloadPrompt />}
        {user ? (
          <SignedInWebsite name={user.name} role={user.role} userId={user.id}>{children}</SignedInWebsite>
        ) : (
          <>
            <GuestWebsiteChrome><header className="site-header">
              <div className="header-inner">
                <HeaderBrand/>
                <SiteNavigation/>
                <div className="header-controls">
                  <LanguageSelector />
                  <HeaderAccountLink/>
                  <MobileNavigation>
                    <summary aria-label="Navigation menu"><span className="menu-icon" aria-hidden="true"><i></i><i></i><i></i></span><span><UiText text="Menu"/></span></summary>
                    <SiteNavigation mobile/>
                  </MobileNavigation>
                  <div className="header-actions">
                    <OpenServiceApp/>
                  </div>
                </div>
              </div>
            </header></GuestWebsiteChrome>
            {children}
          </>
        )}
        {user ? <SearchVoice/> : <GuestWebsiteChrome><SearchVoice/><WorkspaceUtilities/></GuestWebsiteChrome>}
        </SessionView>
        </LanguageProvider>
      </body>
    </html>
  );
}

