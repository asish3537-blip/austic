import Link from "next/link";
import {NewYearHero} from "@/components/new-year-hero";
import {newYearHeroActive} from "@/lib/new-year-hero";
import { getCurrentUser } from "@/lib/auth";
import { ScoofooWorkspace } from "@/components/scoofoo-workspace";
import { ScoofooWordmark } from "@/components/scoofoo-wordmark";
import { EasySignIn } from "@/components/easy-sign-in";
import { PasswordSignInForm } from "@/components/recovery-forms";
import { googleClientId } from "@/lib/easy-sign-in";
import { emailConfig } from "@/lib/email";
import { UiText } from "@/components/ui-language";

export const metadata = { title: "School tiffins" };

export default async function ScoofooAppPage() {
  const user = await getCurrentUser();
  const googleEnabled = Boolean(googleClientId());
  const emailEnabled = Boolean(emailConfig());
  return <main className="sf-shell pk-scoofoo-app">
    <header className="sf-workspace-head">
      <div className="pk-scoofoo-title"><div className="pk-scoofoo-brand-row"><Link href="/asap">← ASAP Delivery</Link><ScoofooWordmark/></div><h1><UiText text={user?.role === "DELIVERY_AGENT" ? "Your school delivery route" : "Home to school tiffins"}/></h1></div>
      <Link href="/scoofoo"><UiText text="How ScooFoo works"/></Link>
    </header>
    {user?.status==="ACTIVE"&&newYearHeroActive()&&<NewYearHero role={user.role==="DELIVERY_AGENT"?"DELIVERY_AGENT":user.role==="MOTHER"?"MOTHER":"CUSTOMER"}/>}
    {user?.status === "ACTIVE" ? <ScoofooWorkspace role={user.role}/> : <section className="sf-intro">
      {(googleEnabled || emailEnabled) && <EasySignIn googleEnabled={googleEnabled} emailEnabled={emailEnabled} scoofoo/>}
      <details open={!googleEnabled && !emailEnabled}>
        <summary><UiText text="Use email and password"/></summary>
        <PasswordSignInForm scoofoo/>
      </details>
    </section>}
  </main>;
}
