import { DeliveryHighlights } from "@/components/partner-highlights";
import { AsapWorkspace } from "@/components/asap-workspace";
import { ScoofooWorkspace } from "@/components/scoofoo-workspace";
import { UiText } from "@/components/ui-language";
import { requireRole } from "@/lib/auth";
import { DeliveryWorkspace } from "@/components/delivery-workspace";

export default async function DeliveryDashboardPage() {
  await requireRole("DELIVERY_AGENT");
  return <main className="dashboard-shell delivery-dashboard">
    <div className="dashboard-head"><div><h1><UiText text="Delivery partner workspace"/></h1></div></div>
    <DeliveryHighlights/>
    <AsapWorkspace mode="courier"/>
    <section id="meal-deliveries" aria-label="Meal deliveries"><DeliveryWorkspace /></section>
    <details id="school-deliveries"><summary>ScooFoo · <UiText text="School tiffins"/></summary><ScoofooWorkspace role="DELIVERY_AGENT"/></details>
  </main>;
}
