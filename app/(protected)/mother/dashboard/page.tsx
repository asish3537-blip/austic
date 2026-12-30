import {kitchenTips} from "@/lib/kitchen-tips";
import {PartnerFeedback} from "@/components/workspace-feedback";
import Link from "next/link";
import { AppIcon } from "@/components/app-icon";

import { KitchenBrandingEditor } from "@/components/kitchen-branding-editor";
import { UiText } from "@/components/ui-language";
import { requireRole } from "@/lib/auth";
import { MotherWorkspace } from "@/components/mother-workspace";

export default async function MotherDashboardPage() {
  const user = await requireRole("MOTHER");
  return <main className="dashboard-shell mother-dashboard">

    <MotherWorkspace name={user.name.trim().split(/\s+/)[0]}/>
    <Link className="market-entry kitchen-shop-entry" href="/mother/marketplace">
      <AppIcon name="shop"/>
      <span><strong><UiText text="Your homemade product shop"/></strong><small><UiText text="Sattu, sweets & pickles"/></small></span>
      <span aria-hidden="true">→</span>
    </Link>
    
    {kitchenTips.configMode()!==null&&<Link className="market-entry kitchen-shop-entry" href="/mother/tips"><span aria-hidden="true">♡</span><span><strong><UiText text="Kitchen tips"/></strong><small><UiText text="Request UPI payout"/></small></span><span aria-hidden="true">→</span></Link>}
    <KitchenBrandingEditor ownerName={user.name} />
  <div id="partner-feedback"><PartnerFeedback userId={user.id} role="MOTHER"/></div>
  </main>;
}
