import {redirect} from "next/navigation";
import {getCurrentUser,roleHome} from "@/lib/auth";
import Link from "next/link";
import {AuthPanel} from "@/components/auth-panel";
import {SignUpForm} from "@/components/auth-forms";
import {LocalEmailNotice} from "@/components/local-email-notice";
import {UiText} from "@/components/ui-language";
export default async function JoinPage(){
 const user=await getCurrentUser();
 if(user)redirect(user.role==="MOTHER"?roleHome(user):"/account/workspaces?apply=MOTHER");
 return <AuthPanel eyebrow="" title="Join Paustik Kitchen" description="" guided welcome showBrowse={false}><LocalEmailNotice/><SignUpForm initialRole="MOTHER"/><div className="auth-entry-links"><Link href="/mother-guide"><UiText text="Explore Paustik Kitchen"/></Link><Link href="/sign-up"><UiText text="Create a Customer account"/></Link></div></AuthPanel>;}
