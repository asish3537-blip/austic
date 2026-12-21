import { prisma } from "@/lib/prisma";
import { emailConfig } from "@/lib/email";
import { offersEmailConsent, orderEmailConsent, welcomeEmailKind } from "@/lib/customer-email-kinds";

export async function CustomerJourneyOverview({now}:{now:Date}) {
  const eligible = { role: "CUSTOMER", status: "ACTIVE", emailVerifiedAt: { not: null }, email: { not: { endsWith: "@paustik.invalid" } } } as const;
  const period = new Date(now.getTime() - 30 * 86400_000);
  const [welcome, orderOptIns, offerOptIns, firstOrderAudience, orders] = await Promise.all([
    prisma.notification.count({ where: { kind: welcomeEmailKind, emailSentAt: { gte: period } } }),
    prisma.user.count({ where: { ...eligible, notifications: { some: { kind: orderEmailConsent } } } }),
    prisma.user.count({ where: { ...eligible, notifications: { some: { kind: offersEmailConsent } } } }),
    prisma.user.count({ where: { ...eligible, notifications: { some: { kind: offersEmailConsent } }, customerOrders: { none: { status: "DELIVERED" } } } }),
    prisma.notification.count({ where: { kind: { in: ["ORDER", "DELIVERY"] }, user: { role: "CUSTOMER" }, emailSentAt: { gte: period } } }),
  ]);
  return (
    <section className="console-card" id="customer-journey" aria-labelledby="customer-journey-title">
      <h2 id="customer-journey-title">Customer journey</h2>
      <p>{emailConfig() ? "Email sender configured" : "Email sender setup required"}</p>
      <div className="console-two-col">
        <article><h3>Welcome</h3><p>Sent after customers confirm their email. {welcome} sent in the last 30 days.</p></article>
        <article><h3>Purchases and delivery</h3><p>{orderOptIns} customers opted in. {orders} updates sent in the last 30 days.</p></article>
        <article><h3>Promotional audience</h3><p>{offerOptIns} customers opted in. {firstOrderAudience} have no delivered orders, and {offerOptIns-firstOrderAudience} have a delivered order.</p><p>Campaign sending is pending offer and audience approval.</p></article>
        <article><h3>Product availability</h3><p>Customers can request a one-time email for Sonali Kitchen’s sattu. Availability checks run daily.</p></article>
      </div>
    </section>
  );
}
