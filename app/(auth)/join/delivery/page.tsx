import {AsapWordmark} from "@/components/asap-delivery-brand";
import {redirect} from "next/navigation";
import {getCurrentUser,roleHome} from "@/lib/auth";
import Link from "next/link";
import {AuthPanel} from "@/components/auth-panel";
import {SignUpForm} from "@/components/auth-forms";
import {LocalEmailNotice} from "@/components/local-email-notice";
import {UiText} from "@/components/ui-language";
export default async function JoinPage(){
 const user=await getCurrentUser();
 if(user)redirect(user.role==="DELIVERY_AGENT"?roleHome(user):"/account/workspaces?apply=DELIVERY_AGENT");
 return <AuthPanel eyebrow="" title="Join ASAP Delivery" description="" guided welcome showBrowse={false}><div className="auth-role-mark"><AsapWordmark/></div><LocalEmailNotice/><SignUpForm initialRole="DELIVERY_AGENT"/><div className="auth-entry-links"><Link href="/delivery-guide"><UiText text="How local delivery works"/></Link><Link href="/sign-up"><UiText text="Create a Customer account"/></Link></div></AuthPanel>;}
