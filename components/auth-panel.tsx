import {SupportLinks} from "@/components/support-links";
import Link from "next/link";
import {UiText} from "@/components/ui-language";
import { HeroFoodVideo } from "@/components/hero-food-video";

export function AuthPanel({ children, title, foodVideo = false, showBrowse = true, guided = false }: { eyebrow: string; title: string; description: string; children: React.ReactNode; foodVideo?: boolean; showBrowse?: boolean; guided?: boolean }) {
  return (
    <main className={guided ? "simple-auth paustik-auth-scene auth-wizard-scene" + (foodVideo ? " auth-wizard-glass" : "") : foodVideo ? "simple-auth paustik-auth-scene" : "simple-auth"}>
      {foodVideo && <HeroFoodVideo />}
      <h1 className="visually-hidden"><UiText text={title}/></h1>
      <section className="auth-panel account-phone">
        {foodVideo && !guided && <div className="account-phone-indicator" aria-hidden="true" />}
        {!foodVideo && !guided && <div className="account-phone-cover" aria-hidden="true" />}
        {showBrowse && <div className="auth-back-row"><Link href="/browse" className="browse-sign-in-back"><span aria-hidden="true">←</span><UiText text="Browse kitchens first"/></Link></div>}
        {children}
        <SupportLinks showWhatsApp={false} />
      </section>
    </main>
  );
}
