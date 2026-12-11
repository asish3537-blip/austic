import {AsapDeliveryCard} from "@/components/asap-delivery-brand";
import { AsapWorkspace } from "@/components/asap-workspace";
import { ScoofooWorkspace } from "@/components/scoofoo-workspace";
import { UiText } from "@/components/ui-language";
import { requireRole } from "@/lib/auth";
import { DeliveryWorkspace } from "@/components/delivery-workspace";

export default async function DeliveryDashboardPage() {
  await requireRole("DELIVERY_AGENT");
  return <main className="dashboard-shell delivery-dashboard">
    <div className="dashboard-head"><div><span className="eyebrow"><UiText text="Delivery partner workspace"/></span><h1><UiText text="ASAP Delivery partner workspace"/></h1></div></div>
    <AsapDeliveryCard role="rider"/>
    <nav aria-label="ASAP Delivery workspaces" className="sf-actions"><a href="#asap-deliveries"><UiText text="ASAP parcel jobs"/></a><a href="#meal-deliveries"><UiText text="ASAP meal jobs"/></a><a href="#school-deliveries">ScooFoo</a></nav>
    <AsapWorkspace mode="courier"/>
    <section id="meal-deliveries" aria-label="Meal deliveries"><DeliveryWorkspace /></section>
    <details id="school-deliveries"><summary>ScooFoo school deliveries</summary><ScoofooWorkspace role="DELIVERY_AGENT"/></details>
  </main>;
}
