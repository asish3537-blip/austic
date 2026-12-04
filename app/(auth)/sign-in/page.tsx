import { kitchenId } from "@/lib/kitchen-handoff";
import { AuthPanel } from "@/components/auth-panel";
import { PasswordSignInForm } from "@/components/recovery-forms";
import { EasySignIn } from "@/components/easy-sign-in";
import { googleClientId } from "@/lib/easy-sign-in";
import { emailConfig } from "@/lib/email";
import { SignInForm } from "@/components/auth-forms";
import { UiText } from "@/components/ui-language";
import { phoneOtpChannels } from "@/lib/phone-otp";

export const dynamic = "force-dynamic";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ kitchen?: string | string[] }> }) {
  const kitchen = kitchenId((await searchParams).kitchen);
  const googleEnabled = Boolean(googleClientId());
  const emailEnabled = Boolean(emailConfig());
  const channels = phoneOtpChannels();
  const hasQuickSignIn = channels.length > 0 || googleEnabled || emailEnabled;
  return (
    <AuthPanel eyebrow="Secure account access" title="Sign in to Paustik" description="" foodVideo>
      {channels.length > 0 && <SignInForm kitchen={kitchen} channels={channels} />}
      {(emailEnabled || googleEnabled) && <EasySignIn googleEnabled={googleEnabled} emailEnabled={emailEnabled} kitchen={kitchen} emailFirst />}
      {hasQuickSignIn ? (
        <details><summary><UiText text="Use email and password" /></summary><PasswordSignInForm kitchen={kitchen} /></details>
      ) : <PasswordSignInForm kitchen={kitchen} />}
    </AuthPanel>
  );
}
