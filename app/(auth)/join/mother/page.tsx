import {getCurrentUser,roleHome} from "@/lib/auth";
import Link from "next/link";
import {AuthPanel} from "@/components/auth-panel";
import {SignUpForm} from "@/components/auth-forms";
import {LocalEmailNotice} from "@/components/local-email-notice";
import {UiText} from "@/components/ui-language";
export default async function JoinPage(){
 const user=await getCurrentUser();
 if (user) return (
  <AuthPanel eyebrow="" title="Join Paustik Kitchen" description="" foodVideo>
   <p><UiText text={user.role === "MOTHER"
    ? "Open Paustik Kitchen to finish your profile and publish your menu."
    : "To apply with a different account, sign out from your profile menu, then return here."}/></p>
   <p><Link href="/mother-guide"><UiText text="Explore Paustik Kitchen"/> →</Link></p>
   <p className="partner-entry-links"><Link href={roleHome(user)}><UiText text="Back to your workspace"/></Link></p>
  </AuthPanel>
 );
 return <AuthPanel eyebrow="" title="Join Paustik Kitchen" description="" guided showBrowse={false}><LocalEmailNotice/><SignUpForm initialRole="MOTHER"/><div className="auth-entry-links"><Link href="/mother-guide"><UiText text="Explore Paustik Kitchen"/></Link><Link href="/sign-up"><UiText text="Create a Customer account"/></Link></div></AuthPanel>;}
