import { publicPilotEnabled } from "@/lib/pilot-catalog";
import {SupportLinks} from "@/components/support-links";
import {AsapWordmark} from "@/components/asap-delivery-brand";
import Link from "next/link";
import { getCurrentUser, roleHome } from "@/lib/auth";
import { UiText } from "@/components/ui-language";
import { AsapWorkspace } from "@/components/asap-workspace";

export default async function AsapPage() {
  const user = await getCurrentUser();
  return <main className="dashboard-shell">
    <div className="asap-banner"><AsapWordmark/><div><h1><UiText text="Send a tiffin or small product"/></h1>
      <p><UiText text="One sealed package up to 30 × 25 × 20 cm and 5 kg. Drop-off must be within 5 km straight line."/></p></div></div>
    {user?.status === "ACTIVE" && ["CUSTOMER","MOTHER"].includes(user.role) ? <AsapWorkspace mode="sender"/> :
      <p><Link className="button" href={user ? roleHome(user) : "/sign-in?asap=1"}>
        <UiText text={!user ? "Sign in to send a package" : user.role === "DELIVERY_AGENT" ? "Open rider workspace" : "My account"}/>
      </Link></p>}

    {publicPilotEnabled()&&<p><Link className="text-link" href="/pilot/asap">Try a practice ASAP parcel</Link></p>}
    {!user&&<nav className="sf-actions">
      <Link className="text-link" href="/customer/orders"><UiText text="For customers"/></Link>
      <Link className="text-link" href="/mother/dashboard#incoming-orders"><UiText text="For Mother Kitchens"/></Link>
    </nav>}
    <section className="dashboard-card" aria-label="Meal delivery">
      <h2><UiText text="Meal delivery"/></h2>
      <p><UiText text="When the kitchen marks a paid meal order Ready for Pickup, eligible ASAP riders can accept the job."/></p>
      {user?.role === "MOTHER" ? <Link className="text-link" href="/mother/dashboard#incoming-orders"><UiText text="Open incoming orders"/></Link> : user?.role !== "DELIVERY_AGENT" && <Link className="text-link" href={user?.role === "CUSTOMER" ? "/customer/orders" : "/browse"}><UiText text={user?.role === "CUSTOMER" ? "Track meal orders" : "Browse meals"}/></Link>}
    </section>
    <SupportLinks showWhatsApp={false}/>
  </main>;
}
