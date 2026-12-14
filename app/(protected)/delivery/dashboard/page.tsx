import { DeliveryHighlights } from "@/components/partner-highlights";
import { AsapWorkspace } from "@/components/asap-workspace";
import { ScoofooWorkspace } from "@/components/scoofoo-workspace";
import { UiText } from "@/components/ui-language";
import { requireRole } from "@/lib/auth";
import { DeliveryWorkspace } from "@/components/delivery-workspace";

export default async function DeliveryDashboardPage() {
  await requireRole("DELIVERY_AGENT");
  return <main className="dashboard-shell delivery-dashboard">
    <div className="dashboard-head"><div><h1>Asep Delivery</h1><p>Paustik meals, ScooFoo school tiffins and parcels.</p></div></div>
    <nav className="work-jumps" aria-label="Asep Delivery">
      <a href="#meal-deliveries"><UiText text="Paustik meals"/></a>
      <a href="#school-deliveries">ScooFoo</a>
      <a href="#asap-deliveries"><UiText text="Parcels"/></a>
    </nav>
    <DeliveryHighlights/>
    <section id="meal-deliveries" aria-label="Meal deliveries"><DeliveryWorkspace /></section>
    <AsapWorkspace mode="courier"/>
    <section id="school-deliveries"><h2>ScooFoo via Asep · <UiText text="School tiffins"/></h2><ScoofooWorkspace role="DELIVERY_AGENT"/></section>
  </main>;
}
