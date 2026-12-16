import {getCurrentUser,roleHome} from "@/lib/auth";
import Link from "next/link";
import {AuthPanel} from "@/components/auth-panel";
import {SignUpForm} from "@/components/auth-forms";
import {LocalEmailNotice} from "@/components/local-email-notice";
import {UiText} from "@/components/ui-language";
export default async function JoinPage(){
 const user=await getCurrentUser();
 if (user) return (
  <AuthPanel eyebrow="" title="Become a Delivery Partner" description="" foodVideo>
   <p><UiText text={user.role === "DELIVERY_AGENT"
    ? "You already have a Delivery Partner account. Review your profile and delivery area in Settings."
    : "You are signed in to Paustik. To apply with a different account, sign out from your profile menu, then return here."}/></p>
   <p><Link href="/delivery-guide"><UiText text="How local delivery works"/> →</Link></p>
   <p className="partner-entry-links">
    <Link href={roleHome(user)}><UiText text="Back to your workspace"/></Link>
    {user.role === "DELIVERY_AGENT" && <Link href="/account/settings#delivery-preferences"><UiText text="Set delivery area and GPS"/></Link>}
   </p>
  </AuthPanel>
 );
 return <AuthPanel eyebrow="" title="Become a Delivery Partner" description="" foodVideo><p><UiText text="Partner accounts require Paustik approval."/></p><p><Link href="/delivery-guide"><UiText text="How local delivery works"/> →</Link></p><LocalEmailNotice/><SignUpForm initialRole="DELIVERY_AGENT"/><p className="partner-entry-links"><Link href="/sign-in"><UiText text="Sign in"/></Link><Link href="/sign-up"><UiText text="Create a Customer account"/></Link></p></AuthPanel>;}
