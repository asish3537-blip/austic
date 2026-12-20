import {AsapWordmark} from "@/components/asap-delivery-brand";
import { redirect } from "next/navigation";
import { getCurrentUser, roleHome } from "@/lib/auth";
import { afterSignIn, kitchenId } from "@/lib/kitchen-handoff";
import { AuthPanel } from "@/components/auth-panel";
import { PasswordSignInForm } from "@/components/recovery-forms";
import { EasySignIn } from "@/components/easy-sign-in";
import { googleClientId } from "@/lib/easy-sign-in";
import { emailConfig } from "@/lib/email";
import { SignInForm } from "@/components/auth-forms";
import { UiText } from "@/components/ui-language";
import { phoneOtpChannels } from "@/lib/phone-otp";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ kitchen?: string | string[]; whatsapp?: string; rider?: string; asap?: string }> }) {
  const params = await searchParams;
  const kitchen = kitchenId(params.kitchen);
  const rider=params.rider==="1";
  const asap = params.asap === "1";
  const user = await getCurrentUser();
  if (user) redirect(afterSignIn(roleHome(user), kitchen, false, asap));
  const googleEnabled = !rider && Boolean(googleClientId());
  const emailEnabled = Boolean(emailConfig());
  const whatsappTest = params.whatsapp === "test";
  const channels = phoneOtpChannels(whatsappTest);
  const hasQuickSignIn = (!rider && channels.length > 0) || googleEnabled || emailEnabled;
  return (
    <AuthPanel eyebrow="Secure account access" title={rider?"ASAP Delivery":asap?"Send a tiffin":"Sign in to Paustik"} description="" foodVideo showBrowse={false}>
      {rider?<><AsapWordmark/><p>Use the email on your rider account. <Link className="text-link" href="/join/delivery">Register as an ASAP rider →</Link></p></>:<p className="form-note"><Link className="text-link" href="/sign-in?rider=1">ASAP Delivery partner sign in →</Link></p>}
      {asap && <p className="form-note"><UiText text="Sign in to continue to your ASAP tiffin booking."/></p>}
      {!rider && channels.length > 0 && <SignInForm kitchen={kitchen} asap={asap} channels={channels} />}
      {!rider && whatsappTest && (channels.includes("whatsapp")
        ? <p className="form-note"><Link className="text-link" href={asap ? "/sign-up?whatsapp=test&asap=1" : "/sign-up?whatsapp=test"}>Create an account with a WhatsApp test code</Link></p>
        : <p className="form-note" role="status">WhatsApp test delivery is waiting for its Meta sender.</p>)}
      {(emailEnabled || googleEnabled) && <EasySignIn googleEnabled={!rider && googleEnabled} emailEnabled={emailEnabled} kitchen={kitchen} asap={asap} rider={rider} emailFirst />}
      {hasQuickSignIn ? (
        <details open><summary><UiText text="Use email and password" /></summary><PasswordSignInForm rider={rider} kitchen={kitchen} asap={asap} /></details>
      ) : <PasswordSignInForm rider={rider} kitchen={kitchen} asap={asap} />}
    </AuthPanel>
  );
}
