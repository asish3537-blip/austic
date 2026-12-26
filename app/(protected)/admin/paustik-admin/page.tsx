import "../dashboard/operations.css";
import {weeklyPayoutCutoff} from "@/lib/weekly-payout-policy";
import {retainedValue} from "@/lib/settlement";
import {incomeMoney} from "@/lib/earnings-estimates";
import { UiText } from "@/components/ui-language";
import Link from "next/link";
import {CustomerJourneyOverview} from "@/components/customer-journey-overview";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { reportDays, reportStart, reportDate, rupees, statusLabel } from "@/lib/admin-report";
export const dynamic = "force-dynamic";
export default async function AdminOverview({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const admin=await requireRole("ADMIN");
  const start=weeklyPayoutCutoff();
  const days = reportDays((await searchParams).days); const now = new Date(); const since = new Date(reportStart(days, now));
  const [orders, payments, users, kitchens, subscriptions, pendingPartners, complaints, settled, notices, unread, deliveries, pendingPayment, payouts, recent] = await Promise.all([
    prisma.order.groupBy({ by: ["status"], where: { orderNumber: { not: { startsWith: "TEST-LIFE-" } }, orderedAt: { gte: since, lte: now } }, _count: { _all: true } }),
    prisma.$queryRaw<Array<{ day: string; amount: string }>>`SELECT to_char(captured_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS day, sum(amount)::text AS amount FROM paustik_marketplace.payments WHERE currency = 'INR' AND captured_at >= ${since} AND captured_at <= ${now} GROUP BY 1 ORDER BY 1`,
    prisma.user.groupBy({ by: ["role"], where: { email: { not: { endsWith: "@paustik.invalid" } } }, _count: { _all: true } }),
    prisma.kitchen.count({ where: { isAcceptingOrders: true } }), prisma.subscription.count({ where: { status: "ACTIVE", customer: { email: { not: { endsWith: "@paustik.invalid" } } } } }),
    prisma.user.count({ where: { role: { in: ["MOTHER", "DELIVERY_AGENT"] }, status: "PENDING" } }),
    prisma.complaint.count({ where: { status: { in: ["OPEN", "IN_REVIEW"] },NOT:{category:{startsWith:"App feedback · "}} } }),
    prisma.order.findMany({where:{status:"DELIVERED",currency:"INR",orderNumber:{not:{startsWith:"TEST-"}},customer:{email:{not:{endsWith:"@paustik.invalid"}}},
      OR:[{delivery:{deliveredAt:{gte:start}}},{scheduledFor:{gte:start},delivery:{is:{deliveredAt:null}}},{scheduledFor:{gte:start},delivery:null}]},
      select:{paymentStatus:true,totalAmount:true,taxAmount:true,mother:{select:{userId:true}},delivery:{select:{agent:{select:{userId:true}}}},
        walletEntries:{where:{direction:"CREDIT",reference:{startsWith:"group-saving:"}},select:{amount:true}},
        ledgerEntries:{where:{category:"REFUND"},select:{id:true},take:1},
        earnings:{where:{currency:"INR",status:{not:"REVERSED"}},select:{beneficiaryRole:true,userId:true,netAmount:true}}}}),
    prisma.notification.findMany({where:{userId:admin.id},orderBy:{createdAt:"desc"},take:5,select:{id:true,title:true,createdAt:true,readAt:true}}),
    prisma.notification.count({where:{userId:admin.id,readAt:null}}),
    prisma.delivery.count({where:{status:{in:["ASSIGNED","ACCEPTED","GOING_TO_PICKUP","PICKED_UP","OUT_FOR_DELIVERY"]},order:{orderNumber:{not:{startsWith:"TEST-"}}}}}),
    prisma.order.count({where:{paymentStatus:"PENDING",status:{notIn:["DELIVERED","FAILED","CANCELLED"]},orderNumber:{not:{startsWith:"TEST-"}}}}),
    prisma.payout.count({where:{status:{in:["PENDING","APPROVED","PROCESSING"]}}}),
    prisma.order.findMany({ where: { orderNumber: { not: { startsWith: "TEST-LIFE-" } } }, orderBy: { orderedAt: "desc" }, take: 8, include: { customer: { select: { name: true } }, kitchen: { select: { name: true } } } }),
  ]);
  const margins=settled.flatMap(o=>{
    if(o.paymentStatus!=="CAPTURED"||o.ledgerEntries.length)return [];
    const mother=o.earnings.find(e=>e.beneficiaryRole==="MOTHER"&&e.userId===o.mother.userId);
    const rider=o.earnings.find(e=>e.beneficiaryRole==="DELIVERY_AGENT"&&e.userId===o.delivery?.agent?.userId);
    if(!mother||!rider)return [];
    const credits=o.walletEntries.reduce((n,e)=>n+Math.round(Number(e.amount)*100),0)/100;
    const value=retainedValue(Number(o.totalAmount)-credits,Number(o.taxAmount),Number(mother.netAmount),Number(rider.netAmount));
    return value===null?[]:[Math.round(value*100)];
  });
  const total = orders.reduce((n, row) => n + row._count._all, 0); const delivered = orders.find(row => row.status === "DELIVERED")?._count._all ?? 0;
  const receipts = payments.reduce((n, p) => n + Number(p.amount), 0);
  const buckets = Array.from({ length: days }, (_, i) => { const date = new Date(since.getTime() + i * 86400000); return { date: reportDate(date), value: 0 }; });
  for (const payment of payments) { const b = buckets.find(row => row.date === payment.day); if (b) b.value += Number(payment.amount); }
  const max = Math.max(1, ...buckets.map(b => b.value));
  return <main className="console-page"><div className="console-page-head"><div><span className="eyebrow">Your business at a glance</span><h1><UiText text="Operations overview"/></h1><p>From the first meal to the last delivery.</p></div><div className="console-period" aria-label="Reporting period">{[7, 30, 90].map(n => <Link aria-current={n === days ? "page" : undefined} key={n} href={`?days=${n}`}>{n} days</Link>)}</div></div>
    <details className="console-card"><summary>Preview & partner tools</summary><Link className="console-preview-entry" href="/admin/app-preview"><span><strong>Preview the app</strong><small>Customer · Mother kitchen · Delivery tracking</small></span><b>Explore screens →</b></Link>
    <Link className="console-preview-entry" href="/admin/earnings"><span><strong>Partner earnings & future income</strong><small>Mother shares · Adjustable courier estimates · Recorded transactions</small></span><b>Open income desk →</b></Link></details>
    <p className="console-freshness">Database snapshot · {now.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST · <a href={`?days=${days}`}>Refresh</a></p>
    <section className="ops-grid" aria-label="Operations overview">
      {[
        ["Customer receipts",incomeMoney(receipts),days+" days · before refunds","/admin/analytics"],
        ["Orders placed",total,delivered+" delivered · "+days+" days","/admin/orders"],
        ["Active subscriptions",subscriptions,"Across all kitchens","/admin/orders"],
        ["Payment pending",pendingPayment,"Open orders including COD","/admin/dashboard"],
        ["Active deliveries",deliveries,"Assigned through drop-off","/admin/dispatch"],
        ["Partner reviews",pendingPartners,"Kitchens and riders","/admin/dashboard"],
        ["Payout queue",payouts,"Pending through processing","/admin/earnings"],
        ["Platform earnings",margins.length?incomeMoney(margins.reduce((a,b)=>a+b,0)/100):"—","This week · "+margins.length+"/"+settled.length+" reconciled · before processor and operating costs","/admin/earnings"]
      ].map(([name,value,detail,href])=><Link key={name} prefetch={false} href={String(href)} className="ops-cell"><span>{name} ↗</span><strong>{value}</strong><small>{detail}</small></Link>)}
    </section>
    <section className="ops-notices" aria-label="Recent notifications">
      <header><h2>Recent notifications · {unread} unread</h2><a href={`?days=${days}`}>Refresh</a></header>
      {notices.map(n=><div key={n.id}><span>{!n.readAt&&<b aria-label="Unread">● </b>}{n.title}</span><time dateTime={n.createdAt.toISOString()}>{n.createdAt.toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST</time></div>)}
      {!notices.length&&<p>No notifications for this account yet.</p>}
      <Link href="/admin/campaigns">Review campaign drafts →</Link>
    </section>
    <section className="console-two-col"><article className="console-card"><div className="console-card-head"><div><h2>Receipts over time</h2><p>Captured customer payments · INR · daily in IST</p></div><a className="console-text-link" href={`/api/admin/reports?days=${days}`}>Export CSV ↓</a></div><div className="console-chart" role="img" aria-label={`Daily receipts across ${days} days. Total ${rupees(receipts)}. Hover or focus a bar for the exact daily value.`}>{buckets.map(b => <div tabIndex={0} key={b.date} title={`${b.date}: ${rupees(b.value)}`} aria-label={`${b.date}: ${rupees(b.value)}`}><i style={{ height: `${b.value / max * 100}%` }} /><span>{b.date}: {rupees(b.value)}</span></div>)}</div><div className="console-chart-axis"><span>{buckets[0].date}</span><span>{receipts ? "Daily receipts" : "No captured receipts in this period"}</span><span>{buckets.at(-1)!.date}</span></div></article><article className="console-card"><h2><UiText text="Needs your attention"/></h2><Link className="console-task" href="/admin/dashboard"><span>Partner applications<small>Mother and courier approvals</small></span><b>{pendingPartners} →</b></Link><Link className="console-task" href="/admin/support"><span>Open complaints<small>Open or under review</small></span><b>{complaints} →</b></Link><Link className="console-task" href="/admin/map"><span>Kitchens accepting orders<small>View neighbourhood coverage</small></span><b>{kitchens} →</b></Link></article></section>
    <div className="profit-tools"><Link href="/admin/analytics#profitability">Pricing calculator →</Link><Link href="/admin/audience">People & email →</Link><Link href="/feedback">App feedback →</Link></div><details className="console-card"><summary>Customer activity</summary><CustomerJourneyOverview now={now}/></details>
    <section className="console-two-col"><article className="console-card"><h2><UiText text="Order pipeline"/></h2><p>Orders placed during the selected period</p>{orders.length ? orders.map(row => <div className="console-status-row" key={row.status}><span>{statusLabel(row.status)}</span><meter min={0} max={Math.max(1, total)} value={row._count._all} aria-label={statusLabel(row.status)} /><b>{row._count._all}</b></div>) : <p className="console-empty">No orders placed in this period yet.</p>}</article><article className="console-card"><h2><UiText text="Your community"/></h2><p>Registered accounts · all time</p>{users.map(row => <div className="console-community" key={row.role}><span>{statusLabel(row.role)}</span><strong>{row._count._all}</strong></div>)}<Link className="console-text-link" href="/admin/accounts">Manage people & roles →</Link></article></section>
    <section className="console-card"><div className="console-card-head"><div><h2><UiText text="Latest orders"/></h2><p>Most recent across all dates</p></div><Link className="console-text-link" href="/admin/orders">View all orders →</Link></div><div className="console-table-wrap"><table className="console-table"><thead><tr><th>Order</th><th><UiText text="Customer"/></th><th><UiText text="Kitchen"/></th><th>Status</th><th>Payment</th></tr></thead><tbody>{recent.map(order => <tr key={order.id}><td><strong>{order.orderNumber}</strong></td><td>{order.customer.name}</td><td>{order.kitchen.name}</td><td><span className="console-pill">{statusLabel(order.status)}</span></td><td>{statusLabel(order.paymentStatus)}</td></tr>)}</tbody></table>{!recent.length && <p className="console-empty">Orders will appear here once customers place them.</p>}</div></section>
  </main>;
}
