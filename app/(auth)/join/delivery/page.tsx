import {getCurrentUser,roleHome} from "@/lib/auth";
import {redirect} from "next/navigation";
import Link from "next/link";
import {AuthPanel} from "@/components/auth-panel";
import {SignUpForm} from "@/components/auth-forms";
import {LocalEmailNotice} from "@/components/local-email-notice";
import {UiText} from "@/components/ui-language";
export default async function JoinPage(){
 const user=await getCurrentUser();
 if(user)redirect(roleHome(user));
 return <AuthPanel eyebrow="" title="Become a Delivery Partner" description="" foodVideo><p><UiText text="Partner accounts require Paustik approval."/></p><p><Link href="/delivery-guide"><UiText text="How local delivery works"/> →</Link></p><LocalEmailNotice/><SignUpForm initialRole="DELIVERY_AGENT"/><p className="partner-entry-links"><Link href="/sign-in"><UiText text="Sign in"/></Link><Link href="/sign-up"><UiText text="Create a Customer account"/></Link></p></AuthPanel>;}
