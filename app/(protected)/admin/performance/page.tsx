import Link from "next/link";
import { UiText } from "@/components/ui-language";
import { requireRole } from "@/lib/auth";
import { reportDays, reportStart } from "@/lib/admin-report";
import { loadKitchenPerformance, loadRiderPerformance } from "@/lib/admin-partner-performance";

export const metadata = { title: "Partner performance" };

export default async function PartnerPerformancePage({ searchParams }: {
  searchParams: Promise<{ days?: string; view?: string }>;
}) {
  await requireRole("ADMIN");
  const params = await searchParams;
  const days = reportDays(params.days);
  const view = params.view === "riders" ? "riders" : "kitchens";
  const now = new Date();
  const since = new Date(reportStart(days, now));
  const href = (period = days, tab = view) => `/admin/performance?days=${period}&view=${tab}`;
  const kitchens = view === "kitchens" ? await loadKitchenPerformance(since, now).catch(() => null) : [];
  const riders = view === "riders" ? await loadRiderPerformance(since, now).catch(() => null) : [];
  const hasRows = Boolean(kitchens?.length || riders?.length);
  const columns = view === "kitchens" ? ["Kitchen", "Scheduled", "Delivered", "Cancelled or failed"]
    : ["Rider", "Marketplace deliveries", "On time", "ASAP parcels"];
  return <main className="console-page">
    <header className="console-page-head">
      <div><h1><UiText text="Partner performance"/></h1>
        <p><UiText text="Kitchen and delivery outcomes for the selected period."/></p></div>
      <nav className="console-period" aria-label="Report period">
        {[7, 30, 90].map(period => <Link key={period} href={href(period)} aria-current={days === period ? "page" : undefined}>
          {period} <UiText text="days"/>
        </Link>)}
      </nav>
    </header>
    <nav className="console-period" aria-label="Partner group">
      <Link href={href(days,"kitchens")} aria-current={view === "kitchens" ? "page" : undefined}><UiText text="Kitchens"/></Link>
      <Link href={href(days,"riders")} aria-current={view === "riders" ? "page" : undefined}><UiText text="Riders"/></Link>
    </nav>
    <section className="console-card partner-performance">
      <h2><UiText text={view === "kitchens" ? "Kitchen outcomes" : "Delivery outcomes"}/></h2>
      <p className="console-footnote"><UiText text={view === "kitchens"
        ? "By scheduled day in IST. Lists up to 30 kitchens with the most orders."
        : "Delivered / assigned. On-time counts use recorded marketplace delivery times. ASAP uses booking dates. Lists up to 30 riders."}/></p>
      {(!kitchens || !riders) ? <div className="console-empty" role="alert">
        <p><UiText text="Performance could not load."/></p>
        <a className="button button-small button-quiet" href={href()}><UiText text="Retry"/></a>
      </div> : hasRows ? <div className="console-table-wrap"><table className="console-table">
        <thead><tr>{columns.map(label => <th key={label} scope="col"><UiText text={label}/></th>)}</tr></thead>
        <tbody>
          {kitchens.map(row => <tr key={row.id}><th scope="row">{row.name}</th><td>{row.scheduled}</td><td>{row.delivered}</td><td>{row.cancelled}</td></tr>)}
          {riders.map(row => <tr key={row.id}><th scope="row">{row.name}</th><td>{row.delivered} / {row.scheduled}</td>
            <td>{row.timedDeliveries ? row.onTime + " / " + row.timedDeliveries : "—"}</td><td>{row.parcelsDelivered} / {row.parcels}</td></tr>)}
        </tbody>
      </table></div> : <p className="console-empty"><UiText text="No partner activity in this period."/></p>}
    </section>
  </main>;
}
