import Link from "next/link";
import { AppIcon } from "@/components/app-icon";

import { KitchenBrandingEditor } from "@/components/kitchen-branding-editor";
import { UiText } from "@/components/ui-language";
import { requireRole } from "@/lib/auth";
import { MotherWorkspace } from "@/components/mother-workspace";

export default async function MotherDashboardPage() {
  await requireRole("MOTHER");
  return <main className="dashboard-shell mother-dashboard">

    <MotherWorkspace />
    <Link className="market-entry kitchen-shop-entry" href="/mother/marketplace">
      <AppIcon name="shop"/>
      <span><strong><UiText text="Your homemade product shop"/></strong><small><UiText text="Sattu, sweets & pickles"/></small></span>
      <span aria-hidden="true">→</span>
    </Link>
    
    <details className="dashboard-card"><summary><UiText text="Kitchen profile & logo"/></summary><KitchenBrandingEditor /></details>
  </main>;
}
