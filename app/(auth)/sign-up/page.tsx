import {getCurrentUser,roleHome} from "@/lib/auth";
import { afterSignIn } from "@/lib/kitchen-handoff";
import { redirect } from "next/navigation";
import Link from "next/link";
import { LocalEmailNotice } from "@/components/local-email-notice";
import { AuthPanel } from "@/components/auth-panel";
import { SignUpForm } from "@/components/auth-forms";
import { UiText } from "@/components/ui-language";
import { EasySignIn } from "@/components/easy-sign-in";
import { googleClientId } from "@/lib/easy-sign-in";
import { phoneOtpChannels } from "@/lib/phone-otp";
export const dynamic = "force-dynamic";
export default async function SignUpPage({searchParams}:{searchParams:Promise<{role?:string;school?:string;whatsapp?:string;asap?:string}>}) {
 const user=await getCurrentUser();
 const {role,whatsapp,school,asap:entry}=await searchParams;
 const scoofoo=school==="1";
 const asap = entry === "1";
 if(user)redirect(afterSignIn(roleHome(user), undefined, scoofoo, asap));
 if(role==="MOTHER") redirect("/join/mother");
 if(role==="DELIVERY_AGENT") redirect("/join/delivery");
 const whatsappTest = whatsapp === "test";
 const channels = phoneOtpChannels(whatsappTest);
 return <AuthPanel eyebrow="" title="Create an account" description="" foodVideo><LocalEmailNotice/>{whatsappTest && (channels.includes("whatsapp") ? <p className="form-note"><Link href={asap ? "/sign-in?whatsapp=test&asap=1" : "/sign-in?whatsapp=test"}>Sign in with a WhatsApp test code</Link></p> : <p className="form-note" role="status">WhatsApp test delivery is waiting for its Meta sender.</p>)}<SignUpForm channels={channels} asap={asap} scoofoo={scoofoo}/>{Boolean(googleClientId())&&<EasySignIn googleEnabled emailEnabled={false} registration asap={asap} scoofoo={scoofoo}/>}<p className="partner-entry-links"><Link href="/join/mother"><UiText text="Become a Mother Kitchen Partner"/></Link><Link href="/join/delivery"><UiText text="Become a Delivery Partner"/></Link></p></AuthPanel>;
}
