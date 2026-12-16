import { prisma } from "@/lib/prisma";
import { getProductCatalog } from "@/lib/food-marketplace";
import { emailConfig } from "@/lib/email";

const watchKind = "HELP_SATTU_WATCH";
const watchLifetimeMs = 30 * 86400_000;

export async function findAvailableSonaliSattu(userId: string) {
  const { products } = await getProductCatalog(userId);
  return products.find(product => /\bsattu\b|ସତୁ|सत्तू/i.test(product.name) &&
    /\bsonali\b/i.test(product.kitchen) && product.serviceable && product.deliveryAvailable);
}

export function sonaliProductLink(kitchenId: string) {
  return "/customer/marketplace?product=sattu&kitchen=" + kitchenId + "#product-catalog";
}

export async function setSonaliWatch(userId: string, enabled: boolean) {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${watchKind + userId}))::text`;
    if (!enabled) {
      await tx.notification.updateMany({
        where: { userId, kind: watchKind, emailPending: true },
        data: { emailPending: false },
      });
      return;
    }
    const since = new Date(Date.now() - watchLifetimeMs);
    const current = await tx.notification.findFirst({
      where: { userId, kind: watchKind, emailPending: true, createdAt: { gte: since } },
      select: { id: true },
    });
    if (!current) await tx.notification.create({
      data: {
        userId, kind: watchKind, emailPending: true, readAt: new Date(),
        title: "Sonali Kitchen availability alert",
        body: "You asked Paustik to email you once when sattu from Sonali Kitchen becomes available for your delivery location. This alert expires after 30 days.",
      },
    });
  });
}

export async function sendSonaliAvailabilityAlerts() {
  const config = emailConfig();
  if (!config) return;
  const now = new Date();
  const cutoff = new Date(now.getTime() - watchLifetimeMs);
  const retryBefore = new Date(now.getTime() - 60_000);
  const pending = await prisma.notification.findMany({
    where: {
      kind: watchKind, emailPending: true, emailSentAt: null, emailAttempts: { lt: 3 },
      createdAt: { gte: cutoff }, OR: [{ emailAttemptAt: null }, { emailAttemptAt: { lt: retryBefore } }],
      user: { role: "CUSTOMER", status: "ACTIVE", emailVerifiedAt: { not: null }, email: { not: { endsWith: "@paustik.invalid" } } },
    },
    select: { id: true, userId: true, emailAttempts: true, user: { select: { email: true } } },
    orderBy: [{ emailAttemptAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }],
    take: 15,
  });
  await Promise.allSettled(pending.map(async alert => {
    const product = await findAvailableSonaliSattu(alert.userId);
    if (!product) {
      await prisma.notification.updateMany({ where: { id: alert.id, emailPending: true, emailAttempts: alert.emailAttempts }, data: { emailAttemptAt: now } });
      return;
    }
    const claim = await prisma.notification.updateMany({
      where: { id: alert.id, emailAttempts: alert.emailAttempts, emailPending: true, emailSentAt: null },
      data: { emailAttemptAt: now, emailAttempts: { increment: 1 } },
    });
    if (!claim.count) return;
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + config.apiKey, "Content-Type": "application/json",
        "Idempotency-Key": "paustik-sattu-watch/" + alert.id,
      },
      body: JSON.stringify({
        from: config.from, to: [alert.user.email], subject: "Sattu from Sonali Kitchen is available",
        text: "You asked for this one-time update. Sattu from Sonali Kitchen was available for your saved address when Paustik checked. Open Paustik to see current stock and delivery options.\n\nhttps://paustik.in" + sonaliProductLink(product.kitchenId),
      }),
      signal: AbortSignal.timeout(8_000), cache: "no-store",
    });
    if (!response.ok) return;
    await prisma.notification.update({
      where: { id: alert.id },
      data: {
        emailPending: false, emailSentAt: new Date(),
        title: "Sattu availability email sent",
        body: "Paustik sent the one-time Sonali Kitchen availability email you requested.",
      },
    });
  }));
}
