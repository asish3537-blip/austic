import Link from "next/link";
import { ScoofooWordmark } from "@/components/scoofoo-wordmark";
import { PwaInstallButton } from "@/components/pwa-runtime";
import { UiText } from "@/components/ui-language";

export const metadata = { title: "Install ScooFoo" };

export default function InstallScoofooPage() {
  return <main className="entry-card scoofoo-install-page">
    <h1><ScoofooWordmark/></h1>
    <p><UiText text="Add ScooFoo to your home screen to book and track school tiffin pickups."/></p>
    <PwaInstallButton app="ScooFoo"/>
    <p><Link href="/scoofoo"><UiText text="Open ScooFoo in your browser"/></Link></p>
  </main>;
}
