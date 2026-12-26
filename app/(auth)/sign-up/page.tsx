import {getCurrentUser,roleHome} from "@/lib/auth";
import { afterSignIn } from "@/lib/kitchen-handoff";
import { redirect } from "next/navigation";
import {UiText} from "@/components/ui-language";
import Link from "next/link";
import { LocalEmailNotice } from "@/components/local-email-notice";
import { AuthPanel } from "@/components/auth-panel";
import { SignUpForm } from "@/components/auth-forms";
import { googleClientId } from "@/lib/easy-sign-in";
import { phoneOtpChannels } from "@/lib/phone-otp";
export const dynamic = "force-dynamic";
export default async function SignUpPage({searchParams}:{searchParams:Promise<{role?:string;school?:string;whatsapp?:string;earn?:string;asap?:string}>}) {
 const user=await getCurrentUser();
 const {earn,role,whatsapp,school,asap:entry}=await searchParams;
 const scoofoo=school==="1";
 const asap = entry === "1";
 const partner=earn==="MOTHER"||earn==="DELIVERY_AGENT"?earn:null;
 if(user&&partner)redirect("/account/workspaces?apply="+partner);
 if(user)redirect(afterSignIn(roleHome(user), undefined, scoofoo, asap));
 if(role==="MOTHER") redirect("/join/mother");
 if(role==="DELIVERY_AGENT") redirect("/join/delivery");
 const whatsappTest = whatsapp === "test";
 const channels = phoneOtpChannels(whatsappTest);
 return <AuthPanel eyebrow="" title="Create an account" description="" guided welcome showBrowse={false}>{partner&&<p className="form-note"><strong>{partner==="MOTHER"?"Mother Kitchen":"ASAP Delivery"}</strong><br/><UiText text="Start as a customer. Add partner details after sign-in."/></p>}<LocalEmailNotice/>{whatsappTest && (channels.includes("whatsapp") ? <p className="form-note"><Link href={asap ? "/sign-in?whatsapp=test&asap=1" : "/sign-in?whatsapp=test"}>Sign in with a WhatsApp test code</Link></p> : <p className="form-note" role="status">WhatsApp test delivery is waiting for its Meta sender.</p>)}<SignUpForm channels={channels} asap={asap} scoofoo={scoofoo} googleEnabled={Boolean(googleClientId())}/></AuthPanel>;
}
