import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { AsapWorkspace } from "@/components/asap-workspace";

export default async function AsapPage() {
  const user = await getCurrentUser();
  return <main className="dashboard-shell">
    <div className="dashboard-head"><div><span className="eyebrow">Local deliveries</span><h1>Paustik ASAP Delivery</h1>
      <p>Send packed food or one small item to someone nearby.</p></div></div>
    {user?.status === "ACTIVE" && ["CUSTOMER","MOTHER"].includes(user.role) ? <AsapWorkspace mode="sender"/> :
      <p><Link className="button" href={user?.role === "DELIVERY_AGENT" ? "/delivery/dashboard" : "/sign-in"}>
        {user?.role === "DELIVERY_AGENT" ? "Open rider workspace" : "Sign in to send a package"}
      </Link></p>}
  </main>;
}
