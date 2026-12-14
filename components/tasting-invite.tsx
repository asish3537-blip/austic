import Link from "next/link";
import { publicPilotEnabled } from "@/lib/pilot-catalog";
import { tastingOpen } from "@/lib/tasting-week";
import { UiText } from "@/components/ui-language";
import { PwaInstallButton } from "@/components/pwa-runtime";

export function TastingInvite({signedIn=false}:{signedIn?:boolean}) {
  return <div className="app-entry-options">
    <PwaInstallButton tryApp={signedIn?"/app":"/browse"}/>
    {publicPilotEnabled() && tastingOpen() && <Link href="/pilot/week">
      <UiText text="10 test kitchens · No charges or deliveries"/> →
    </Link>}
  </div>;
}
