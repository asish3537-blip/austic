import { redirect } from "next/navigation";
import { getCurrentUser, roleHome } from "@/lib/auth";
import { isLocalAuthMode } from "@/lib/local-auth-mode";

export const dynamic = "force-dynamic";

export default async function AppEntryPage({ searchParams }: { searchParams: Promise<{ from?: string | string[] }> }) {
  const user = await getCurrentUser();
  if (user) redirect(isLocalAuthMode() ? "/account/local-demo" : roleHome(user));

  const { from } = await searchParams;
  redirect(from === "download" ? "/sign-in" : "/browse");
}
