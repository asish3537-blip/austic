import { redirect } from "next/navigation";
import { getCurrentUser, roleHome } from "@/lib/auth";
import { afterSignIn, kitchenId } from "@/lib/kitchen-handoff";
import { AuthPanel } from "@/components/auth-panel";
import { PasswordSignInForm } from "@/components/recovery-forms";

export default async function PasswordSignInPage({ searchParams }: { searchParams: Promise<{ kitchen?: string | string[] }> }) {
  const kitchen = kitchenId((await searchParams).kitchen);
  const user = await getCurrentUser();
  if (user) redirect(afterSignIn(roleHome(user), kitchen));
  return <AuthPanel eyebrow="Secure account access" title="Welcome back to Paustik." description="Sign in to your neighbourhood food account with the email and password you set." foodVideo><PasswordSignInForm kitchen={kitchen} /></AuthPanel>;
}
