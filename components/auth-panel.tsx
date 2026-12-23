import Link from "next/link";
import {BrandWordmark} from "@/components/brand-wordmark";
import Image from "next/image";
import {LanguageSelector, UiText} from "@/components/ui-language";
import { HeroFoodVideo } from "@/components/hero-food-video";

export function AuthPanel({ children, title, foodVideo = false, showBrowse = false, guided = false, welcome = false }: { eyebrow: string; title: string; description: string; children: React.ReactNode; foodVideo?: boolean; showBrowse?: boolean; guided?: boolean; welcome?: boolean }) {
  if (welcome) return (
    <main className="simple-auth paustik-auth-scene auth-wizard-scene auth-wizard-glass paustik-account-entry">
      <HeroFoodVideo />
      <section className="auth-panel account-phone" aria-label={title}>
        <div className="entry-language"><LanguageSelector/></div>
        <div className="entry-brand"><BrandWordmark width={200} height={80} priority/></div>
        <h1 className="visually-hidden"><UiText text={title}/></h1>
        {children}
        <div className="entry-services" aria-label="Paustik services">
          <Link href="/join/mother" aria-label="Join Paustik Kitchens"><Image src="/assets/paustik-mother-wordmark.webp" width={114} height={38} alt="Paustik Kitchens" unoptimized/></Link>
          <span aria-hidden="true"/>
          <Link href="/join/delivery" aria-label="Join ASAP Delivery"><Image src="/assets/asap-wordmark-transparent.webp" width={108} height={36} alt="ASAP Delivery" unoptimized/></Link>
        </div>
        <nav className="entry-footer" aria-label="Account support">
          <Link href="/help"><UiText text="Help & support"/></Link>
          <Link href="/privacy"><UiText text="Privacy notice"/></Link>
        </nav>
      </section>
    </main>
  );
  return (
    <main className={guided ? "simple-auth paustik-auth-scene auth-wizard-scene" + (foodVideo ? " auth-wizard-glass" : "") : foodVideo ? "simple-auth paustik-auth-scene" : "simple-auth"}>
      {foodVideo && <HeroFoodVideo />}
      <h1 className="visually-hidden"><UiText text={title}/></h1>
      <section className="auth-panel account-phone">
        {foodVideo && !guided && <div className="account-phone-indicator" aria-hidden="true" />}
        {!foodVideo && !guided && <div className="account-phone-cover" aria-hidden="true" />}
        {showBrowse && <div className="auth-back-row"><Link href="/browse" className="browse-sign-in-back"><span aria-hidden="true">←</span><UiText text="Browse kitchens first"/></Link></div>}
        {children}
        <p className="auth-free-contact"><Link href="/help"><UiText text="Help & support"/></Link></p>
      </section>
    </main>
  );
}
