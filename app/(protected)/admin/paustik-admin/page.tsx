import "../dashboard/operations.css";
import {NewYearHero} from "@/components/new-year-hero";
import {newYearHeroActive} from "@/lib/new-year-hero";
import {weeklyPayoutCutoff} from "@/lib/weekly-payout-policy";
import {retainedValue} from "@/lib/settlement";
import {incomeMoney} from "@/lib/earnings-estimates";
import { AdminAttentionQueue, AdminWorkspaceShortcuts, AdminReadiness } from "@/components/admin-overview-panels";
import { declinedOfferReviewFilter, pendingCancellationFilter, pendingMealChangeFilter, pendingPaymentFilter } from "@/lib/admin-offer-monitor";
import { isEmailConfigured } from "@/lib/email";
import { isPhoneOtpConfigured } from "@/lib/phone-otp";
import { isDemoAuthEnabled } from "@/lib/demo-auth";
import { razorpayConfig } from "@/lib/razorpay";
import { payoutConfig } from "@/lib/razorpayx";
import {manualConfig} from "@/lib/manual-upi";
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
  const [orders, payments, users, kitchens, subscriptions, pendingPartners, complaints, settled, notices, unread, deliveries, pendingPayment, payouts, recent, declinedOrders, pendingCancellations, pendingMealChanges] = await Promise.all([
    prisma.order.groupBy({ by: ["status"], where: { orderNumber: { not: { startsWith: "TEST-" } }, customer:{email:{not:{endsWith:"@paustik.invalid"}}}, orderedAt: { gte: since, lte: now } }, _count: { _all: true } }),
    prisma.$queryRaw<Array<{ day: string; amount: string }>>`SELECT to_char(p.captured_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS day, sum(p.amount)::text AS amount FROM paustik_marketplace.payments p JOIN paustik_marketplace.orders o ON o.id = p.order_id JOIN paustik_marketplace.users u ON u.id = o.customer_id WHERE p.currency = 'INR' AND p.captured_at >= ${since} AND p.captured_at <= ${now} AND o.order_number NOT LIKE 'TEST-%' AND u.email NOT LIKE '%@paustik.invalid' GROUP BY 1 ORDER BY 1`,
    prisma.user.groupBy({ by: ["role"], where: { email: { not: { endsWith: "@paustik.invalid" } } }, _count: { _all: true } }),
    prisma.kitchen.count({ where: { isAcceptingOrders: true, verificationStatus:"APPROVED", mother:{user:{status:"ACTIVE",email:{not:{endsWith:"@paustik.invalid"}}}} } }), prisma.subscription.count({ where: { status: "ACTIVE", customer: { email: { not: { endsWith: "@paustik.invalid" } } } } }),
    prisma.user.count({ where: { role: { in: ["MOTHER", "DELIVERY_AGENT"] }, status: "PENDING", email:{not:{endsWith:"@paustik.invalid"}} } }),
    prisma.complaint.count({ where: { status: { in: ["OPEN", "IN_REVIEW"] },NOT:{category:{startsWith:"App feedback · "}} } }),
    prisma.order.findMany({where:{status:"DELIVERED",currency:"INR",orderNumber:{not:{startsWith:"TEST-"}},customer:{email:{not:{endsWith:"@paustik.invalid"}}},
      OR:[{delivery:{deliveredAt:{gte:start}}},{scheduledFor:{gte:start},delivery:{is:{deliveredAt:null}}},{scheduledFor:{gte:start},delivery:null}]},
      select:{paymentStatus:true,totalAmount:true,taxAmount:true,mother:{select:{userId:true}},delivery:{select:{agent:{select:{userId:true}}}},
        walletEntries:{where:{direction:"CREDIT",reference:{startsWith:"group-saving:"}},select:{amount:true}},
        ledgerEntries:{where:{category:"REFUND"},select:{id:true},take:1},
        earnings:{where:{currency:"INR",status:{not:"REVERSED"}},select:{beneficiaryRole:true,userId:true,netAmount:true}}}}),
    prisma.notification.findMany({where:{userId:admin.id},orderBy:{createdAt:"desc"},take:5,select:{id:true,title:true,createdAt:true,readAt:true}}),
    prisma.notification.count({where:{userId:admin.id,readAt:null}}),
    prisma.delivery.count({where:{status:{in:["ASSIGNED","ACCEPTED","GOING_TO_PICKUP","PICKED_UP","OUT_FOR_DELIVERY"]},order:{orderNumber:{not:{startsWith:"TEST-"}},customer:{email:{not:{endsWith:"@paustik.invalid"}}}}}}),
    prisma.order.count({where:pendingPaymentFilter}),
    prisma.payout.count({where:{status:{in:["PENDING","APPROVED","PROCESSING"]},user:{email:{not:{endsWith:"@paustik.invalid"}}}}}),
    prisma.order.findMany({ where: { orderNumber: { not: { startsWith: "TEST-" } },customer:{email:{not:{endsWith:"@paustik.invalid"}}} }, orderBy: { orderedAt: "desc" }, take: 8, include: { customer: { select: { name: true } }, kitchen: { select: { name: true } } } }),
    prisma.order.count({where:declinedOfferReviewFilter(now)}),
    prisma.cancellationRequest.count({where:pendingCancellationFilter}),
    prisma.mealChangeRequest.count({where:pendingMealChangeFilter}),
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
  const countRole=(role:string)=>users.find(row=>row.role===role)?._count._all??0;
  const checkout=razorpayConfig(),payout=payoutConfig(),manual=manualConfig(),demoAuth=isDemoAuthEnabled();
  return <main className="console-page ops-overview">
    <header className="ops-hero"><div><span className="ops-eyebrow">Paustik administration</span><h1><UiText text="Operations overview"/></h1><p><UiText text="Welcome, {name}" values={{name:admin.name}}/></p></div>
      <div className="ops-hero-meta"><span><UiText text="Database snapshot"/> · {now.toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST</span><a href={`?days=${days}`} className="ops-refresh"><UiText text="Refresh"/> ↻</a></div>
    </header>
    {newYearHeroActive(now)&&<NewYearHero role="ADMIN"/>}
    <AdminAttentionQueue items={[
      {title:"Partner applications",value:pendingPartners,href:"/admin/dashboard#partner-review"},
      {title:"Unassigned after decline · today",value:declinedOrders,href:"/admin/dispatch#declined-deliveries",urgent:true},
      {title:"Payment pending",value:pendingPayment,href:"/admin/orders?view=payment"},
      {title:"Payout queue",value:payouts,href:"/admin/earnings#weekly-payouts"},
      {title:"Open complaints",value:complaints,href:"/admin/support",urgent:true},
      {title:"Cancellation requests",value:pendingCancellations,href:"/admin/orders?view=requests"},
      {title:"Meal change requests",value:pendingMealChanges,href:"/admin/orders?view=requests"},
    ]}/>
    <div className="ops-section-heading"><h2><UiText text="Business overview"/></h2><div className="console-period" aria-label="Reporting period">{[7,30,90].map(n=><Link prefetch={false} aria-current={n===days?"page":undefined} key={n} href={`?days=${n}`}>{n} <UiText text="days"/></Link>)}</div></div>
    <section className="ops-grid" aria-label="Operations overview">
      {[
        ["Recorded captured payments",incomeMoney(receipts),days+" days · before refunds; not bank receipts","/admin/analytics"],
        ["Orders placed",total,delivered+" delivered · "+days+" days","/admin/orders"],
        ["Active subscriptions",subscriptions,"Across all kitchens","/admin/orders"],
        ["Customers",countRole("CUSTOMER"),"Registered customer profiles · all time","/admin/audience"],
        ["Active deliveries",deliveries,"Assigned through drop-off","/admin/dispatch"],
        ["Kitchens accepting orders",kitchens,"Approved active kitchens","/admin/menus"],
        ["Delivery partners",countRole("DELIVERY_AGENT"),"Registered rider profiles · all time","/admin/audience?group=riders"],
        ["Platform retained value",margins.length?incomeMoney(margins.reduce((a,b)=>a+b,0)/100):"—","This week · "+margins.length+"/"+settled.length+" reconciled · before processor and operating costs","/admin/earnings"]
      ].map(([name,value,detail,href])=><Link key={name} prefetch={false} href={String(href)} className="ops-cell"><span><UiText text={String(name)}/> ↗</span><strong>{value}</strong><small>{detail}</small></Link>)}
    </section>
    <AdminWorkspaceShortcuts/>
    <AdminReadiness checks={[
      {title:"Authentication",status:demoAuth?"Preview mode":"Preview sign-in off",ready:!demoAuth},
      {title:"Email sender",status:isEmailConfigured()?"Configured":"Setup required",ready:!!isEmailConfigured()},
      {title:"Phone verification",status:isPhoneOtpConfigured()?"Configured":"Setup required",ready:!!isPhoneOtpConfigured()},
      {title:"Razorpay checkout",status:!checkout?"Setup required":checkout.id.startsWith("rzp_live_")?"Live key configured":"Test key configured",ready:!!checkout?.id.startsWith("rzp_live_")},
      manual?{title:"Weekly partner payouts",status:`Manual UPI · ₹${(manual.limit/100).toLocaleString("en-IN")} limit`,ready:true}:{title:"RazorpayX payouts",status:payout?.enabled?"Transfer flag enabled":payout?"Transfers disabled":"Setup required",ready:!!payout?.enabled},
    ]}/>
    <section className="console-two-col"><article className="console-card"><div className="console-card-head"><div><h2>Recorded captures over time</h2><p>INR · daily in IST · excludes labelled test orders and synthetic customer emails; includes recorded non-bank payments.</p></div><a className="console-text-link" href={`/api/admin/reports?days=${days}`}>Full report CSV ↓</a></div><div className="console-chart" role="img" aria-label={`Daily recorded captures across ${days} days. Total ${rupees(receipts)}. Hover or focus a bar for the exact daily value.`}>{buckets.map(b => <div tabIndex={0} key={b.date} title={`${b.date}: ${rupees(b.value)}`} aria-label={`${b.date}: ${rupees(b.value)}`}><i style={{ height: `${b.value / max * 100}%` }} /><span>{b.date}: {rupees(b.value)}</span></div>)}</div><div className="console-chart-axis"><span>{buckets[0].date}</span><span>{receipts ? "Daily captured payments" : "No captured payments in this period"}</span><span>{buckets.at(-1)!.date}</span></div></article>
      <article className="ops-notices" aria-label="Recent notifications"><header><h2>Recent notifications · {unread} unread</h2><a href={`?days=${days}`}>Refresh</a></header>{notices.map(n=><div key={n.id}><span>{!n.readAt&&<b aria-label="Unread">● </b>}{n.title}</span><time dateTime={n.createdAt.toISOString()}>{n.createdAt.toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST</time></div>)}{!notices.length&&<p>No notifications for this account yet.</p>}<Link prefetch={false} href="/admin/campaigns">Review campaign drafts →</Link></article>
    </section>
    <details className="console-card"><summary>Customer activity</summary><CustomerJourneyOverview now={now}/></details>
    <section className="console-two-col"><article className="console-card"><h2><UiText text="Order pipeline"/></h2><p>Orders placed during the selected period</p>{orders.length ? orders.map(row => <div className="console-status-row" key={row.status}><span>{statusLabel(row.status)}</span><meter min={0} max={Math.max(1, total)} value={row._count._all} aria-label={statusLabel(row.status)} /><b>{row._count._all}</b></div>) : <p className="console-empty">No orders placed in this period yet.</p>}</article><article className="console-card"><h2><UiText text="Your community"/></h2><p>Registered accounts · all time</p>{users.map(row => <div className="console-community" key={row.role}><span>{statusLabel(row.role)}</span><strong>{row._count._all}</strong></div>)}<Link className="console-text-link" href="/admin/accounts">Manage people & roles →</Link></article></section>
    <section className="console-card"><div className="console-card-head"><div><h2><UiText text="Latest orders"/></h2><p>Most recent across all dates</p></div><Link className="console-text-link" href="/admin/orders">View all orders →</Link></div><div className="console-table-wrap"><table className="console-table"><thead><tr><th>Order</th><th><UiText text="Customer"/></th><th><UiText text="Kitchen"/></th><th>Status</th><th>Payment</th></tr></thead><tbody>{recent.map(order => <tr key={order.id}><td><strong>{order.orderNumber}</strong></td><td>{order.customer.name}</td><td>{order.kitchen.name}</td><td><span className="console-pill">{statusLabel(order.status)}</span></td><td>{statusLabel(order.paymentStatus)}</td></tr>)}</tbody></table>{!recent.length && <p className="console-empty">Orders will appear here once customers place them.</p>}</div></section>
  </main>;
}
