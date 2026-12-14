import Link from "next/link";
import { publicPilotEnabled } from "@/lib/pilot-catalog";
import { tastingOpen } from "@/lib/tasting-week";
import { UiText } from "@/components/ui-language";
import { AppIcon } from "@/components/app-icon";

export function TastingInvite() {
  if (!publicPilotEnabled() || !tastingOpen()) return null;
  return <Link className="tasting-invite" href="/pilot/week">
    <AppIcon name="meal"/>
    <span><strong><UiText text="Try the new Paustik app"/></strong>
      <small><UiText text="10 test kitchens · No charges or deliveries"/></small>
    </span>
    <span aria-hidden="true">→</span>
  </Link>;
}
