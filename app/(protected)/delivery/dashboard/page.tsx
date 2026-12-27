import {RiderFavourites} from "@/components/rider-favourites";
import {PartnerFeedback} from "@/components/workspace-feedback";
import Link from "next/link";
import { ASAP_MAX_KM } from "@/lib/asap-rules";
import { AsapWorkspace } from "@/components/asap-workspace";
import { ScoofooWorkspace } from "@/components/scoofoo-workspace";
import { UiText } from "@/components/ui-language";
import { requireRole } from "@/lib/auth";
import { DeliveryWorkspace } from "@/components/delivery-workspace";

export default async function DeliveryDashboardPage() {
  const user=await requireRole("DELIVERY_AGENT");
  return <main className="dashboard-shell delivery-dashboard">
    <section className="asap-hero">
      <small><UiText text="Rider workspace"/></small><h1>ASAP Delivery</h1>
      <p>Pick up Paustik meals, homemade foods and neighbourhood tiffins.</p>
      <Link href="/account/settings#delivery-preferences"><UiText text="Delivery area & GPS"/> →</Link>
    </section>
    <nav className="asap-choices" aria-label="ASAP Delivery">
      <a href="#meal-deliveries"><UiText text="Paustik jobs"/></a>
      <a href="#asap-deliveries"><UiText text="Home tiffins"/></a>
      <a href="#school-deliveries">SCOFOO <small><UiText text="School tiffins"/></small></a>
    </nav>
    <section id="meal-deliveries" aria-label="Meal deliveries"><DeliveryWorkspace /></section>
    <p><UiText text="Pickup and drop-off limit · {count} km" values={{count:ASAP_MAX_KM}}/></p>
    <AsapWorkspace mode="courier"/>
    <section id="school-deliveries"><h2>SCOFOO · <UiText text="School tiffins"/></h2><ScoofooWorkspace role="DELIVERY_AGENT"/></section>
  <RiderFavourites/>
    <PartnerFeedback userId={user.id} role="DELIVERY_AGENT"/>
  </main>;
}
