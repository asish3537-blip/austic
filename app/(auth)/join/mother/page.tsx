import {getCurrentUser,roleHome} from "@/lib/auth";
import Link from "next/link";
import {AuthPanel} from "@/components/auth-panel";
import {SignUpForm} from "@/components/auth-forms";
import {LocalEmailNotice} from "@/components/local-email-notice";
import {UiText} from "@/components/ui-language";
export default async function JoinPage(){
 const user=await getCurrentUser();
 if (user) return (
  <AuthPanel eyebrow="" title="Become a Mother Kitchen Partner" description="" foodVideo>
   <p><UiText text={user.role === "MOTHER"
    ? "Open your Mother Kitchen workspace to finish your profile and publish your menu."
    : "To apply with a different account, sign out from your profile menu, then return here."}/></p>
   <p><Link href="/mother-guide"><UiText text="Start your Mother Kitchen"/> →</Link></p>
   <p className="partner-entry-links"><Link href={roleHome(user)}><UiText text="Back to your workspace"/></Link></p>
  </AuthPanel>
 );
 return <AuthPanel eyebrow="" title="Become a Mother Kitchen Partner" description="" foodVideo><p><UiText text="Partner accounts require Paustik approval."/></p><p><Link href="/mother-guide"><UiText text="Start your Mother Kitchen"/> →</Link></p><LocalEmailNotice/><SignUpForm initialRole="MOTHER"/><p className="partner-entry-links"><Link href="/sign-in"><UiText text="Sign in"/></Link><Link href="/sign-up"><UiText text="Create a Customer account"/></Link></p></AuthPanel>;}
