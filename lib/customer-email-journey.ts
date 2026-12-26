import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/app/generated/prisma/client";
import { applicationEmailKind, customerEmailConsentKinds, orderEmailConsent, offersEmailConsent, welcomeEmailKind } from "@/lib/customer-email-kinds";

export function welcomeEmailNotification() {
  return {
    kind: welcomeEmailKind,
    title: "Welcome to Paustik",
    body: "Your email is verified. Set your delivery location to discover nearby Mother Kitchens, explore homemade foods, and track orders in Paustik.",
    emailPending: true,
  };
}

export function applicationReceived(userId:string){
  return {userId,kind:applicationEmailKind,title:"Application received",body:"Your Paustik partner application is awaiting review. This is not approval.",emailPending:true};
}

export async function queueCustomerWelcome(tx: Prisma.TransactionClient, userId: string) {
  const claimed = await tx.user.updateMany({
    where: { id: userId, identityOwnerId:null, emailVerifiedAt: null, role: "CUSTOMER", status: "ACTIVE" },
    data: { emailVerifiedAt: new Date() },
  });
  if (claimed.count) {
    await tx.notification.create({ data: { ...welcomeEmailNotification(), userId } });
    return;
  }
  const partner=await tx.user.updateMany({where:{id:userId,identityOwnerId:null,emailVerifiedAt:null,role:{in:["MOTHER","DELIVERY_AGENT"]},status:"PENDING"},data:{emailVerifiedAt:new Date()}});
  if(partner.count)await tx.notification.create({data:applicationReceived(userId)});
}

// Consent belongs to the customer profile, including when a partner owns the login.
export async function customerForPreferences(user:{id:string;role:string;identityOwnerId?:string|null}){
  if(user.role==="CUSTOMER")return user.id;
  if(user.role!=="MOTHER"&&user.role!=="DELIVERY_AGENT")return null;
  const root=user.identityOwnerId??user.id;
  const customer=await prisma.user.findFirst({where:{role:"CUSTOMER",status:"ACTIVE",emailVerifiedAt:{not:null},OR:[{id:root},{identityOwnerId:root}]},select:{id:true}});
  return customer?.id??null;
}

export async function customerEmailSettings(userId: string) {
  const rows = await prisma.notification.findMany({
    where: { userId, kind: { in: customerEmailConsentKinds } },
    select: { kind: true },
  });
  return { orders: rows.some(row => row.kind === orderEmailConsent), offers: rows.some(row => row.kind === offersEmailConsent) };
}

export async function saveCustomerEmailSettings(userId: string, settings: { orders?: boolean; offers?: boolean }) {
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"customer-email:" + userId},0))`;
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
