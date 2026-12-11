import Link from "next/link";

import { KitchenBrandingEditor } from "@/components/kitchen-branding-editor";
import { UiText } from "@/components/ui-language";
import { requireRole } from "@/lib/auth";
import { MotherWorkspace } from "@/components/mother-workspace";

export default async function MotherDashboardPage() {
  await requireRole("MOTHER");
  return <main className="dashboard-shell mother-dashboard">

    <aside className="dashboard-banner" aria-label="ASAP Delivery">
      <p><strong><UiText text="ASAP Delivery"/></strong> · <UiText text="Mark a paid, packed meal Ready for Pickup. Eligible ASAP riders can then accept it."/></p>
      <Link className="text-link" href="#incoming-orders"><UiText text="Open incoming orders"/></Link>
    </aside>
    <MotherWorkspace />
    <Link className="market-entry" href="/mother/marketplace"><strong><UiText text="Your homemade product shop →"/></strong><span><UiText text="Sattu, sweets & pickles"/></span></Link>
    
    <details className="dashboard-card"><summary><UiText text="Kitchen profile & logo"/></summary><KitchenBrandingEditor /></details>
  </main>;
}
