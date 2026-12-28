import {PayReview} from "@/components/extra-pay";
import { requireRole } from "@/lib/auth";
import { DispatchConsole } from "@/components/dispatch-console";
import { declinedOfferReviewFilter } from "@/lib/admin-offer-monitor";
import { prisma } from "@/lib/prisma";
import { UiText } from "@/components/ui-language";
import Link from "next/link";
export const dynamic = "force-dynamic";
export default async function Page() {
  await requireRole("ADMIN");
  const where=declinedOfferReviewFilter();
  const [count,rows]=await Promise.all([
    prisma.order.count({where}),
    prisma.order.findMany({where,orderBy:[{scheduledFor:"asc"},{id:"asc"}],take:25,select:{
      id:true,orderNumber:true,scheduledFor:true,status:true,kitchen:{select:{name:true}},_count:{select:{courierDeclines:true}},
    }}),
  ]);
  return <main className="console-page"><div className="console-page-head"><div><h1><UiText text="Dispatch & offers"/></h1><p>Delivery operations</p></div><Link className="button button-light" href="/admin/paustik-admin">Operations overview</Link></div>
    <section className="console-card" id="declined-deliveries" style={{scrollMarginTop:90}}><h2><UiText text="Unassigned after decline · today"/> ({count})</h2>
      <p>Orders scheduled today (IST) with at least one saved decline, not yet accepted or assigned to a rider, and eligible for fulfilment by payment status. Actual rider eligibility still depends on service area, fleet, capacity and order rules.</p>
      {rows.length?<div className="console-table-wrap"><table className="console-table"><thead><tr><th scope="col">Order</th><th scope="col">Kitchen</th><th scope="col">Scheduled · IST</th><th scope="col">Order status</th><th scope="col">Riders declined</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}><td><Link href={`/admin/orders?q=${encodeURIComponent(row.orderNumber)}`}>{row.orderNumber}</Link></td><td>{row.kitchen.name}</td><td>{row.scheduledFor.toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}</td><td>{row.status.replaceAll("_"," ")}</td><td>{row._count.courierDeclines}</td></tr>)}</tbody></table></div>:<p role="status" className="console-empty">No matching unassigned orders today.</p>}
      {count>rows.length&&<p>Showing first {rows.length} of {count} orders.</p>}
      <p>This view is read-only. A rider may review a previously declined offer from the delivery workspace if it is still eligible.</p>
      <Link prefetch={false} href="/admin/orders?view=active"><UiText text="Orders"/> →</Link>
    </section>
    <PayReview/><DispatchConsole />
  </main>;
}
