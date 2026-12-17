import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/app/generated/prisma/client";
import { customerEmailConsentKinds, orderEmailConsent, offersEmailConsent, welcomeEmailKind } from "@/lib/customer-email-kinds";

export function welcomeEmailNotification() {
  return {
    kind: welcomeEmailKind,
    title: "Welcome to Paustik",
    body: "Your email is verified. Set your delivery location to discover nearby Mother Kitchens, explore homemade foods, and track orders in Paustik.",
    emailPending: true,
  };
}

export async function queueCustomerWelcome(tx: Prisma.TransactionClient, userId: string) {
  const claimed = await tx.user.updateMany({
    where: { id: userId, emailVerifiedAt: null, role: "CUSTOMER", status: "ACTIVE" },
    data: { emailVerifiedAt: new Date() },
  });
  if (claimed.count) await tx.notification.create({ data: { ...welcomeEmailNotification(), userId } });
}

export async function customerEmailSettings(userId: string) {
  const rows = await prisma.notification.findMany({
    where: { userId, kind: { in: customerEmailConsentKinds } },
    select: { kind: true },
  });
  return { orders: rows.some(row => row.kind === orderEmailConsent), offers: rows.some(row => row.kind === offersEmailConsent) };
}

export async function saveCustomerEmailSettings(userId: string, settings: { orders: boolean; offers?: boolean }) {
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${"customer-email:" + userId}))::text`;
    const rows = await tx.notification.findMany({
      where: { userId, kind: { in: customerEmailConsentKinds } },
      select: { kind: true },
    });
    for (const [kind, enabled] of [[orderEmailConsent, settings.orders], [offersEmailConsent, settings.offers]] as const) {
      if (enabled === undefined) continue;
      const current = rows.some(row => row.kind === kind);
      if (enabled && !current) {
        await tx.notification.create({ data: {
          userId, kind, title: "Email preference enabled", body: "The customer chose this email preference.",
          emailPending: false, readAt: new Date(),
        } });
      }
      if (!enabled && current) await tx.notification.deleteMany({ where: { userId, kind } });
    }
  });
}
