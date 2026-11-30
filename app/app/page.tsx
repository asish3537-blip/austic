import Image from "next/image";
import Link from "next/link";
import { UiText } from "@/components/ui-language";
import { redirect } from "next/navigation";
import { getCurrentUser, roleHome } from "@/lib/auth";
import { isLocalAuthMode } from "@/lib/local-auth-mode";

export const dynamic = "force-dynamic";

export default async function AppEntryPage({ searchParams }: { searchParams: Promise<{ from?: string | string[] }> }) {
  const user = await getCurrentUser();
  if (user) redirect(isLocalAuthMode() ? "/account/local-demo" : roleHome(user));

  const { from } = await searchParams;
  if (from === "download") redirect("/sign-in");

  return (
    <main className="app-welcome">
      <Image src="/assets/home-find-meal-v2.webp" alt="" width={800} height={600} priority />
      <section>
        <h1><UiText text="A little home. In every meal."/></h1>
        <Link className="button" href="/browse"><UiText text="Browse kitchens"/></Link>
        <Link href="/"><UiText text="Explore our website"/></Link>
        <Link href="/sign-in"><UiText text="Sign in"/></Link>
      </section>
    </main>
  );
}
