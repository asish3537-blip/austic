import Link from "next/link";
import { UiText } from "@/components/ui-language";
import { redirect } from "next/navigation";
import { getCurrentUser, roleHome } from "@/lib/auth";
import { afterSignIn, kitchenId } from "@/lib/kitchen-handoff";
import { AuthPanel } from "@/components/auth-panel";
import { PasswordSignInForm } from "@/components/recovery-forms";

export default async function PasswordSignInPage({ searchParams }: { searchParams: Promise<{ kitchen?: string | string[]; asap?: string }> }) {
  const params = await searchParams;
  const kitchen = kitchenId(params.kitchen);
  const asap = params.asap === "1";
  const user = await getCurrentUser();
  if (user) redirect(afterSignIn(roleHome(user), kitchen, false, asap));
  return <AuthPanel eyebrow="Secure account access" title="Welcome back to Paustik." description="Sign in to your neighbourhood food account with the email and password you set." guided welcome foodVideo showBrowse={false}><h2><UiText text="Use your password"/></h2><PasswordSignInForm compact kitchen={kitchen} asap={asap} /><p className="auth-wizard-footer"><Link href={asap?"/sign-up?asap=1":"/sign-up"}><UiText text="Create your account"/></Link> · <Link href="/sign-in"><UiText text="Other sign-in methods"/></Link></p></AuthPanel>;
}
