import {RiderFavourites} from "@/components/rider-favourites";
import {PartnerFeedback} from "@/components/workspace-feedback";
import { ASAP_MAX_KM } from "@/lib/asap-rules";
import { AsapWorkspace } from "@/components/asap-workspace";
import { ScoofooWorkspace } from "@/components/scoofoo-workspace";
import { UiText } from "@/components/ui-language";
import { requireRole } from "@/lib/auth";
import { DeliveryWorkspace } from "@/components/delivery-workspace";

export default async function DeliveryDashboardPage() {
  const user=await requireRole("DELIVERY_AGENT");
  return <main className="dashboard-shell delivery-dashboard">
    <section id="meal-deliveries" aria-label="Meal deliveries"><DeliveryWorkspace name={user.name.trim().split(/\s+/)[0]}/></section>
    <p><UiText text="Pickup and drop-off limit · {count} km" values={{count:ASAP_MAX_KM}}/></p>
    <AsapWorkspace mode="courier"/>
    <section id="school-deliveries"><h2>SCOFOO · <UiText text="School tiffins"/></h2><ScoofooWorkspace role="DELIVERY_AGENT"/></section>
  <RiderFavourites/>
    <div id="rider-feedback"><PartnerFeedback userId={user.id} role="DELIVERY_AGENT"/></div>
  </main>;
}
