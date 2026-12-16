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

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ kitchen?: string | string[]; whatsapp?: string; asap?: string }> }) {
  const params = await searchParams;
  const kitchen = kitchenId(params.kitchen);
  const asap = params.asap === "1";
  const user = await getCurrentUser();
  if (user) redirect(afterSignIn(roleHome(user), kitchen, false, asap));
  const googleEnabled = Boolean(googleClientId());
  const emailEnabled = Boolean(emailConfig());
  const whatsappTest = params.whatsapp === "test";
  const channels = phoneOtpChannels(whatsappTest);
  const hasQuickSignIn = channels.length > 0 || googleEnabled || emailEnabled;
  return (
    <AuthPanel eyebrow="Secure account access" title="Sign in to Paustik" description="" foodVideo>
      {asap && <p className="form-note"><UiText text="Sign in to continue to ASAP parcel booking."/></p>}
      {channels.length > 0 && <SignInForm kitchen={kitchen} asap={asap} channels={channels} />}
      {whatsappTest && (channels.includes("whatsapp")
        ? <p className="form-note"><Link className="text-link" href={asap ? "/sign-up?whatsapp=test&asap=1" : "/sign-up?whatsapp=test"}>Create an account with a WhatsApp test code</Link></p>
        : <p className="form-note" role="status">WhatsApp test delivery is waiting for its Meta sender.</p>)}
      {(emailEnabled || googleEnabled) && <EasySignIn googleEnabled={googleEnabled} emailEnabled={emailEnabled} kitchen={kitchen} asap={asap} emailFirst />}
      {hasQuickSignIn ? (
        <details open><summary><UiText text="Use email and password" /></summary><PasswordSignInForm kitchen={kitchen} asap={asap} /></details>
      ) : <PasswordSignInForm kitchen={kitchen} asap={asap} />}
    </AuthPanel>
  );
}
