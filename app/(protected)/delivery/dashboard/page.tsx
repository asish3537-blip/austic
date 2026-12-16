import Link from "next/link";
import { AsapWorkspace } from "@/components/asap-workspace";
import { ScoofooWorkspace } from "@/components/scoofoo-workspace";
import { UiText } from "@/components/ui-language";
import { requireRole } from "@/lib/auth";
import { DeliveryWorkspace } from "@/components/delivery-workspace";

export default async function DeliveryDashboardPage() {
  await requireRole("DELIVERY_AGENT");
  return <main className="dashboard-shell delivery-dashboard">
    <section className="asap-hero">
      <small>RIDER WORKSPACE</small><h1>ASAP Delivery</h1>
      <p>Pick up Paustik meals, homemade foods and neighbourhood tiffins.</p>
      <Link href="/account/settings#delivery-preferences">Delivery area & GPS →</Link>
    </section>
    <nav className="asap-choices" aria-label="ASAP Delivery">
      <a href="#meal-deliveries">Paustik jobs</a>
      <a href="#asap-deliveries">Home tiffins</a>
      <a href="#school-deliveries">ScooFoo <small>School tiffins</small></a>
    </nav>
    <section id="meal-deliveries" aria-label="Meal deliveries"><DeliveryWorkspace /></section>
    <AsapWorkspace mode="courier"/>
    <section id="school-deliveries"><h2>ScooFoo · <UiText text="School tiffins"/></h2><ScoofooWorkspace role="DELIVERY_AGENT"/></section>
  </main>;
}
