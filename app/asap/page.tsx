import {AsapWordmark} from "@/components/asap-delivery-brand";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { UiText } from "@/components/ui-language";
import { AsapWorkspace } from "@/components/asap-workspace";

export default async function AsapPage() {
  const user = await getCurrentUser();
  return <main className="dashboard-shell">
    <div className="dashboard-head"><div><span className="eyebrow">Local deliveries</span><div className="asap-page-mark"><AsapWordmark/></div><h1><UiText text="ASAP Delivery"/></h1>
      <p><UiText text="Order and track meals in Paustik. ASAP riders handle pickup and drop-off."/></p></div></div>
    <section className="dashboard-card" aria-label="Meal delivery">
      <h2><UiText text="Meal delivery"/></h2>
      <p><UiText text="When the kitchen marks a paid meal order Ready for Pickup, eligible ASAP riders can accept the job."/></p>
      {user?.role === "MOTHER" ? <Link className="text-link" href="/mother/dashboard#incoming-orders"><UiText text="Open incoming orders"/></Link> : user?.role !== "DELIVERY_AGENT" && <Link className="text-link" href={user?.role === "CUSTOMER" ? "/customer/orders" : "/browse"}><UiText text={user?.role === "CUSTOMER" ? "Track meal orders" : "Browse meals"}/></Link>}
    </section>
    <h2><UiText text="Send a separate package"/></h2>
    <p><UiText text="Request a local pickup for packed food or one small item."/></p>
    {user?.status === "ACTIVE" && ["CUSTOMER","MOTHER"].includes(user.role) ? <AsapWorkspace mode="sender"/> :
      <p><Link className="button" href={user?.role === "DELIVERY_AGENT" ? "/delivery/dashboard" : "/sign-in"}>
        <UiText text={user?.role === "DELIVERY_AGENT" ? "Open rider workspace" : "Sign in to send a package"}/>
      </Link></p>}
  </main>;
}
