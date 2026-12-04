import { redirect } from "next/navigation";
import { getCurrentUser, roleHome } from "@/lib/auth";
import { isLocalAuthMode } from "@/lib/local-auth-mode";

export const dynamic = "force-dynamic";

export default async function AppEntryPage() {
  const user = await getCurrentUser();
  if (user) redirect(isLocalAuthMode() ? "/account/local-demo" : roleHome(user));

  redirect("/sign-in");
}
