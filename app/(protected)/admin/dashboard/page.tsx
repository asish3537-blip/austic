import "./operations.css";
import { UiText } from "@/components/ui-language";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { AdminPartnerReview } from "@/components/admin-partner-review";
import { AdminPaymentCapture } from "@/components/admin-payment-capture";
import { isDemoAuthEnabled } from "@/lib/demo-auth";
import { isEmailConfigured } from "@/lib/email";
import { isPhoneOtpConfigured } from "@/lib/phone-otp";

type CurrencyAmount = { currency: string; amount: number };
type ActivityItem = {
  id: string;
  at: Date;
  title: string;
  detail: string;
  amount?: { value: number; currency: string };
};

function countRows(rows: Array<{ _count: { _all: number } }>) {
  return rows.reduce((total, row) => total + row._count._all, 0);
}

function money(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: currency.trim(), maximumFractionDigits: 2 }).format(value);
  } catch {
    return `${currency.trim()} ${value.toFixed(2)}`;
  }
}

function label(value: string) {
  return value.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function timestamp(value: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(value);
}

function MoneyRows({ rows, empty = "No ledger entries yet." }: { rows: CurrencyAmount[]; empty?: string }) {
  const nonZeroRows = rows.filter((row) => row.amount !== 0);
  if (!nonZeroRows.length) return <p className="admin-empty-inline">{empty}</p>;
  return <ul className="admin-money-rows">{nonZeroRows.map((row) => <li key={row.currency}><span>{row.currency.trim()}</span><strong>{money(row.amount, row.currency)}</strong></li>)}</ul>;
}

export default async function AdminDashboardPage() {
  const admin=await requireRole("ADMIN");
  const activeOrderStatuses = new Set(["DELIVERED", "CANCELLED", "FAILED"]);
  const activeDeliveryStatuses = new Set(["ASSIGNED", "ACCEPTED", "GOING_TO_PICKUP", "PICKED_UP", "OUT_FOR_DELIVERY"]);

  const [
    notices,unread,awaitingPayment,userGroups,
    orderGroups,
    deliveryGroups,
    paymentGroups,
    ledgerGroups,
    earningGroups,
    payoutGroups,
    recentUsers,
    recentLogins,
    recentOrderEvents,
    recentPayments,
    recentDeliveries,
    recentPayouts,
    recentAdminActions,
    openComplaints,
    pendingCancellations,
    pendingMealChanges,
    ordersNeedingPayment,
  ] = await Promise.all([
    prisma.notification.findMany({where:{userId:admin.id},orderBy:{createdAt:"desc"},take:5,select:{id:true,title:true,createdAt:true,readAt:true}}),
    prisma.notification.count({where:{userId:admin.id,readAt:null}}),
    prisma.order.count({where:{paymentStatus:"PENDING",status:{notIn:["DELIVERED","FAILED","CANCELLED"]},orderNumber:{not:{startsWith:"TEST-LIFE-"}}}}),
    prisma.user.groupBy({ by: ["role", "status"], where: { email: { not: { endsWith: "@paustik.invalid" } } }, _count: { _all: true } }),
    prisma.order.groupBy({ by: ["status"], where: { orderNumber: { not: { startsWith: "TEST-LIFE-" } } }, _count: { _all: true } }),
    prisma.delivery.groupBy({ by: ["status"], where: { order: { orderNumber: { not: { startsWith: "TEST-LIFE-" } } } }, _count: { _all: true } }),
    prisma.payment.groupBy({ by: ["status", "currency"], _sum: { amount: true }, _count: { _all: true } }),
    prisma.paymentLedgerEntry.groupBy({ by: ["category", "currency"], _sum: { amount: true }, _count: { _all: true } }),
    prisma.earning.groupBy({ by: ["beneficiaryRole", "status", "currency"], _sum: { netAmount: true }, _count: { _all: true } }),
    prisma.payout.groupBy({ by: ["status", "currency"], _sum: { amount: true }, _count: { _all: true } }),
    prisma.user.findMany({ where: { role: { not: "ADMIN" }, email: { not: { endsWith: "@paustik.invalid" } } }, orderBy: { createdAt: "desc" }, take: 8, select: { id: true, name: true, role: true, status: true, createdAt: true } }),
    prisma.user.findMany({ where: { lastLoginAt: { not: null } }, orderBy: { lastLoginAt: "desc" }, take: 8, select: { id: true, name: true, role: true, lastLoginAt: true } }),
    prisma.orderEvent.findMany({ where: { order: { orderNumber: { not: { startsWith: "TEST-LIFE-" } } } }, orderBy: { createdAt: "desc" }, take: 8, include: { order: { select: { orderNumber: true } }, actorUser: { select: { name: true } } } }),
    prisma.payment.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { order: { select: { orderNumber: true } } } }),
    prisma.delivery.findMany({ where: { order: { orderNumber: { not: { startsWith: "TEST-LIFE-" } } } }, orderBy: { updatedAt: "desc" }, take: 8, include: { order: { select: { orderNumber: true } }, agent: { select: { user: { select: { name: true } } } } } }),
    prisma.payout.findMany({ orderBy: { requestedAt: "desc" }, take: 6, include: { user: { select: { name: true } } } }),
    prisma.adminActivityLog.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { admin: { select: { name: true } } } }),
    prisma.complaint.count({ where: { status: { in: ["OPEN", "IN_REVIEW"] } } }),
    prisma.cancellationRequest.count({ where: { status: "PENDING" } }),
    prisma.mealChangeRequest.count({ where: { status: "PENDING" } }),
    prisma.order.findMany({
      where: { paymentStatus: "PENDING", status: { notIn: ["CANCELLED", "FAILED"] }, payments: { some: { status: "PENDING" } } },
      orderBy: { scheduledFor: "asc" }, take: 20,
      select: { id: true, orderNumber: true, currency: true, scheduledFor: true, customer: { select: { name: true } }, kitchen: { select: { name: true } }, payments: { where: { status: "PENDING" }, select: { amount: true } } },
    }),
  ]);

  const countFor = (role: string, status?: string) => userGroups
    .filter((row) => row.role === role && (!status || row.status === status))
    .reduce((total, row) => total + row._count._all, 0);
  const totalUsers = countRows(userGroups);
  const pendingPartners = countFor("MOTHER", "PENDING") + countFor("DELIVERY_AGENT", "PENDING");
  const activeOrders = orderGroups.filter((row) => !activeOrderStatuses.has(row.status)).reduce((total, row) => total + row._count._all, 0);
  const activeDeliveries = deliveryGroups.filter((row) => activeDeliveryStatuses.has(row.status)).reduce((total, row) => total + row._count._all, 0);

  const capturedPayments: CurrencyAmount[] = paymentGroups
    .filter((row) => row.status === "CAPTURED")
    .map((row) => ({ currency: row.currency, amount: Number(row._sum.amount ?? 0) }));
  const platformFees: CurrencyAmount[] = ledgerGroups
    .filter((row) => row.category === "PLATFORM_FEE")
    .map((row) => ({ currency: row.currency, amount: Number(row._sum.amount ?? 0) }));
  const unpaidEarnings = (role: "MOTHER" | "DELIVERY_AGENT"): CurrencyAmount[] => earningGroups
    .filter((row) => row.beneficiaryRole === role && (row.status === "PENDING" || row.status === "AVAILABLE"))
    .reduce<CurrencyAmount[]>((totals, row) => {
      const existing = totals.find((entry) => entry.currency === row.currency);
      const amount = Number(row._sum.netAmount ?? 0);
      if (existing) existing.amount += amount;
      else totals.push({ currency: row.currency, amount });
      return totals;
    }, []);
  const paidPayouts: CurrencyAmount[] = payoutGroups
    .filter((row) => row.status === "PAID")
    .map((row) => ({ currency: row.currency, amount: Number(row._sum.amount ?? 0) }));

  const activity: ActivityItem[] = [
    ...recentUsers.map((record) => ({ id: `user-created-${record.id}`, at: record.createdAt, title: "Account created", detail: `${record.name} · ${label(record.role)} · ${label(record.status)}` })),
    ...recentLogins.filter((record) => record.lastLoginAt).map((record) => ({ id: `user-login-${record.id}`, at: record.lastLoginAt!, title: "Account sign-in", detail: `${record.name} · ${label(record.role)}` })),
    ...recentOrderEvents.map((record) => ({ id: `order-event-${record.id}`, at: record.createdAt, title: `Order ${label(record.status)}`, detail: `${record.order.orderNumber}${record.actorUser ? ` · ${record.actorUser.name}` : " · system update"}${record.detail ? ` · ${record.detail}` : ""}` })),
    ...recentPayments.map((record) => ({ id: `payment-${record.id}`, at: record.updatedAt, title: `Payment ${label(record.status)}`, detail: record.order.orderNumber, amount: { value: Number(record.amount), currency: record.currency } })),
    ...recentDeliveries.map((record) => ({ id: `delivery-${record.id}`, at: record.updatedAt, title: `Delivery ${label(record.status)}`, detail: `${record.order.orderNumber}${record.agent ? ` · ${record.agent.user.name}` : " · not assigned"}` })),
    ...recentPayouts.map((record) => ({ id: `payout-${record.id}`, at: record.processedAt ?? record.requestedAt, title: `Payout ${label(record.status)}`, detail: record.user.name, amount: { value: Number(record.amount), currency: record.currency } })),
    ...recentAdminActions.map((record) => ({ id: `admin-${record.id}`, at: record.createdAt, title: label(record.action), detail: `${label(record.entityType)} · ${record.admin.name}` })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 18);

  const phoneOtpReady = isPhoneOtpConfigured();
  const emailVerificationReady = isEmailConfigured();
  const demoAuth = isDemoAuthEnabled();
  const orderStatusRows = [...orderGroups].sort((a, b) => b._count._all - a._count._all);
  const deliveryStatusRows = [...deliveryGroups].sort((a, b) => b._count._all - a._count._all);

  const [summary] = await prisma.$queryRaw<Array<{retained:string|null; counted:number; incomplete:number}>>`
    WITH settled AS (
      SELECT o.id, o.total_amount-o.tax_amount-COALESCE(sum(e.net_amount),0) AS margin,
        count(distinct e.beneficiary_role)=2 AS complete
      FROM paustik_marketplace.orders o
      LEFT JOIN paustik_marketplace.earnings e ON e.order_id=o.id
        AND e.status IN ('AVAILABLE','PAID') AND e.beneficiary_role IN ('MOTHER','DELIVERY_AGENT')
      WHERE o.status='DELIVERED' AND o.payment_status='CAPTURED' AND o.currency='INR'
        AND o.order_number NOT LIKE 'TEST-LIFE-%'
      GROUP BY o.id
    )
    SELECT (sum(margin) FILTER (WHERE complete))::text AS retained,
      (count(*) FILTER (WHERE complete))::int AS counted,
      (count(*) FILTER (WHERE NOT complete))::int AS incomplete FROM settled`;
  return <main className="dashboard-shell admin-dashboard">
    <div className="dashboard-head admin-dashboard-head" style={{ flexWrap: "wrap" }}>
      <div><span className="eyebrow">Paustik operations</span><h1>Admin overview</h1><p>Track accounts, orders, deliveries and recorded money movement.</p></div>
      <Link className="button button-light" href="/admin/accounts">Manage admin accounts</Link>
      <Link className="button button-light" href="/admin/security">Admin security</Link>
      <div className="admin-live-badge"><span aria-hidden="true" /> Live database · {timestamp(new Date())}</div>
    </div>

    {demoAuth && <div className="dashboard-banner admin-warning"><strong>Temporary preview sign-in is on.</strong> Codes are shown in the app and do not verify phone ownership. Disable this mode before accepting real customers.</div>}
    {!demoAuth && !phoneOtpReady && <div className="dashboard-banner admin-warning"><strong>Phone sign-in is not connected.</strong> Customers, mothers and couriers cannot request SMS codes until a phone verification service is configured.</div>}
    {!demoAuth && !emailVerificationReady && <div className="dashboard-banner admin-warning"><strong>Email confirmation is not connected.</strong> Account confirmation links require a configured email sender. Customers and partners must confirm their email before phone-code sign-in can complete.</div>}

    <section className="ops-grid" id="admin-overview" aria-label="Marketplace overview">
      {[
        ["Accounts",totalUsers,countFor("CUSTOMER")+" customers","#admin-activity-title"],
        ["Partner reviews",pendingPartners,countFor("MOTHER","PENDING")+" kitchens · "+countFor("DELIVERY_AGENT","PENDING")+" riders","#partner-review"],
        ["Active orders",activeOrders,"Including reservations","#dispatch-summary"],
        ["Deliveries",activeDeliveries,"Assigned through drop-off","#dispatch-summary"],
        ["Payment pending",awaitingPayment,"Open orders including COD","#payment-review"],
        ["Requests",pendingCancellations+pendingMealChanges+openComplaints,openComplaints+" complaints · "+pendingCancellations+" cancellations · "+pendingMealChanges+" meal changes","#dispatch-summary"],
        ["Payout queue",countRows(payoutGroups.filter(r=>["PENDING","APPROVED","PROCESSING"].includes(r.status))),"Pending through processing","#admin-finance-title"],
        ["Platform earnings",summary.retained===null?"—":money(Number(summary.retained),"INR"),summary.counted+" settled deliveries · before costs","#admin-finance-title"]
      ].map(([name,value,detail,href])=><Link key={name} href={String(href)} className="ops-cell"><span>{name} ↗</span><strong>{value}</strong><small>{detail}</small></Link>)}
    </section>
    <section className="ops-notices" aria-label="Recent admin notifications">
      <header><h2>Recent notifications · {unread} unread</h2><a href="/admin/dashboard">Refresh</a></header>
      {notices.map(n=><div key={n.id}><span>{!n.readAt&&<b aria-label="Unread">● </b>}{n.title}</span><time dateTime={n.createdAt.toISOString()}>{timestamp(n.createdAt)}</time></div>)}
      {!notices.length&&<p>No notifications for this account yet.</p>}
      <a href="#admin-activity-title">View marketplace activity →</a>
    </section>

    <section className="admin-section" id="partner-review" aria-label="Partner onboarding review"><AdminPartnerReview /></section>

    <section className="admin-section" aria-labelledby="admin-finance-title">
      <div className="admin-section-heading"><div><span className="eyebrow">Finance</span><h2 id="admin-finance-title">Income and payouts</h2></div><span className="admin-section-note">Amounts come from saved Paustik payment and ledger records.</span></div>
      <div className="admin-finance-grid">
        <article className="admin-panel"><h3>Captured customer payments</h3><MoneyRows rows={capturedPayments} empty="No captured payments yet." /></article>
        <article className="admin-panel"><h3>Paustik platform fees</h3><MoneyRows rows={platformFees} empty="No platform fees recorded yet." /></article>
        <article className="admin-panel"><h3>Platform earnings · all time</h3>
          <strong>{summary.retained===null?"No settled orders":money(Number(summary.retained),"INR")}</strong>
          <p>{summary.counted} paid deliveries · {summary.incomplete} excluded pending both partner entries</p>
          <small>Order totals less tax, kitchen and rider earnings. Before gateway fees and operating costs. Excludes refunded orders.</small>
        </article>
        <article className="admin-panel"><h3>New customer campaigns · Drafts</h3>
          <p>In-app only · no messages scheduled. Approval required before launch.</p>
          <h4>Welcome to Paustik</h4><p>First visit, no orders · “Find a home kitchen near you and choose your first meal.”</p>
          <Link href="/customer/dashboard?mode=once#customer-discover">Preview daily meals</Link>
          <h4>Plan your week</h4><p>After the first delivery, no subscription · “Choose your meals and delivery dates for the week ahead.”</p>
          <Link href="/customer/dashboard?mode=subscription#customer-discover">Preview weekly plans</Link>
        </article>
        <article className="admin-panel"><h3>Mother earnings awaiting payout</h3><MoneyRows rows={unpaidEarnings("MOTHER")} empty="No unpaid mother earnings." /></article>
        <article className="admin-panel"><h3>Courier earnings awaiting payout</h3><MoneyRows rows={unpaidEarnings("DELIVERY_AGENT")} empty="No unpaid courier earnings." /></article>
        <article className="admin-panel"><h3>Payouts completed</h3><MoneyRows rows={paidPayouts} empty="No completed payouts yet." /></article>
      </div>
      <p className="admin-finance-note">This view reports recorded transactions; it does not collect payments or send bank payouts. Live checkout and payout processing still need a payment-provider integration.</p>
    </section>

    <div id="payment-review"/><AdminPaymentCapture orders={ordersNeedingPayment.map((order) => ({
      id: order.id, orderNumber: order.orderNumber, customer: order.customer.name, kitchen: order.kitchen.name,
      scheduledFor: order.scheduledFor.toISOString(), currency: order.currency,
      amountDue: order.payments.reduce((total, payment) => total + Number(payment.amount), 0),
    }))} />

    <section className="admin-lower-grid">
      <article className="admin-panel admin-status-panel">
        <div className="admin-section-heading"><div><span className="eyebrow">Operations</span><h2 id="dispatch-summary">Order and delivery status</h2></div></div>
        <div className="admin-status-columns">
          <div><h3><UiText text="Orders"/></h3>{orderStatusRows.length ? <ul className="admin-status-list">{orderStatusRows.map((row) => <li key={row.status}><span>{label(row.status)}</span><strong>{row._count._all}</strong></li>)}</ul> : <p className="admin-empty-inline">No orders recorded yet.</p>}</div>
          <div><h3>Deliveries</h3>{deliveryStatusRows.length ? <ul className="admin-status-list">{deliveryStatusRows.map((row) => <li key={row.status}><span>{label(row.status)}</span><strong>{row._count._all}</strong></li>)}</ul> : <p className="admin-empty-inline">No delivery jobs recorded yet.</p>}</div>
        </div>
        <div className="admin-attention-row"><span>Open complaints <strong>{openComplaints}</strong></span><span>Cancellation requests <strong>{pendingCancellations}</strong></span><span>Meal changes <strong>{pendingMealChanges}</strong></span></div>
      </article>

      <article className="admin-panel admin-activity-panel">
        <div className="admin-section-heading"><div><span className="eyebrow">Recent activity</span><h2 id="admin-activity-title">Marketplace activity</h2></div></div>
        <p className="admin-activity-caption">Registrations, sign-ins, order changes, delivery updates, payments, payouts and logged admin actions.</p>
        {activity.length ? <ol className="admin-activity-list">{activity.map((item) => <li key={item.id}>
          <span className="admin-activity-dot" aria-hidden="true" />
          <div className="admin-activity-copy"><strong>{item.title}</strong><span>{item.detail}</span><time dateTime={item.at.toISOString()}>{timestamp(item.at)}</time></div>
          {item.amount && <b className="admin-activity-amount">{money(item.amount.value, item.amount.currency)}</b>}
        </li>)}</ol> : <div className="admin-empty-state"><strong>No activity recorded yet</strong><span>New accounts, orders and payments will appear here as they are created.</span></div>}
      </article>
    </section>
  </main>;
}
