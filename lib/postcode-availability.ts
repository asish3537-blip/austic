import "server-only";
import { prisma } from "@/lib/prisma";
import { customerDeliveryBounds, deliveryPoint, withinCustomerDeliveryArea } from "@/lib/customer-service-area";
import { locatePostcode } from "@/lib/postcode-location";
import { isPracticeDeliveryAddress } from "@/lib/practice-delivery-address";

export const postcodeWatchKind = "POSTCODE_WATCH";
const availableAlertKind = "AREA_AVAILABLE";
export const postcodePattern = /^[1-9][0-9]{5}$/;

const activeKitchen = {
  verificationStatus: "APPROVED",
  isAcceptingOrders: true,
  latitude: { not: null },
  longitude: { not: null },
  mother: { user: { status: "ACTIVE" } },
} as const;

// Coverage uses a matching saved pin when available; otherwise the geocoded
// postal centroid is indicative only. Unknown locations must not be labelled unserved.
export async function postcodeCoverage(postcode: string, customerId?: string, selectedPin?: { latitude:number; longitude:number }) {
  const address = !selectedPin && customerId ? await prisma.address.findFirst({
    where: { userId: customerId, pinCode: postcode, isDefault: true },
    select: { latitude: true, longitude: true, locality: true, pinCode: true },
  }) : null;
  const savedPin = selectedPin ? deliveryPoint(selectedPin) : address && !isPracticeDeliveryAddress(address) ? deliveryPoint(address) : null;
  const point = savedPin ?? await locatePostcode(postcode);
  if (point) {
    const kitchens = await prisma.kitchen.findMany({
      where: { ...activeKitchen, ...customerDeliveryBounds(point) },
      select: { latitude: true, longitude: true, marketplaceRadiusMeters:true },
    });
    return { operational: kitchens.some(k => withinCustomerDeliveryArea(point,k)), known: true, basis: selectedPin ? "selected_pin" : savedPin ? "saved_pin" : "postcode_estimate" };
  }
  const kitchen = await prisma.kitchen.findFirst({ where: { ...activeKitchen, pinCode: postcode }, select: { id: true } });
  return { operational: Boolean(kitchen), known: Boolean(kitchen), basis: "postcode_estimate" };
}

export async function postcodeWatchExists(userId: string, postcode: string) {
  return Boolean(await prisma.notification.findFirst({
    where: { userId, kind: postcodeWatchKind, body: postcode },
    select: { id: true },
  }));
}

export async function savePostcodeWatch(userId: string, postcode: string, enabled: boolean) {
  if (enabled && (await postcodeCoverage(postcode,userId)).operational) return "operational";
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${postcodeWatchKind + userId}))::text`;
    const where = { userId, kind: postcodeWatchKind, body: postcode };
    if (!enabled) {
      await tx.notification.deleteMany({ where });
      return "removed";
    }
    if (await tx.notification.findFirst({ where, select: { id: true } })) return "saved";
    if (await tx.kitchen.findFirst({ where: { ...activeKitchen, pinCode: postcode }, select: { id: true } })) return "operational";
    if (await tx.notification.count({ where: { userId, kind: postcodeWatchKind } }) >= 5) return "limit";
    await tx.notification.create({ data: { ...where, title: "Postal PIN availability watch", readAt: new Date(), emailPending: false } });
    return "saved";
  });
}

// Promote each consent record into one inbox alert. The conditional update
// makes retries and concurrent scheduled runs harmless.
export async function publishPostcodeAlerts(now = new Date()) {
  const kitchens = await prisma.kitchen.findMany({
    where: { ...activeKitchen },
    distinct: ["pinCode"],
    select: { pinCode: true },
  });
  const postcodes = kitchens.flatMap(kitchen => kitchen.pinCode && postcodePattern.test(kitchen.pinCode) ? [kitchen.pinCode] : []);
  if (!postcodes.length) return 0;
  const pending = await prisma.notification.findMany({
    where: { kind: postcodeWatchKind, body: { in: postcodes }, user: { role: "CUSTOMER", status: "ACTIVE" } },
    select: { id: true, body: true },
    orderBy: { createdAt: "asc" },
    take: 100,
  });
  const groups = new Map<string, string[]>();
  for (const { id, body: postcode } of pending) {
    const ids = groups.get(postcode) ?? [];
    ids.push(id);
    groups.set(postcode, ids);
  }
  const published = await Promise.all([...groups].map(([postcode, ids]) => prisma.notification.updateMany({
    where: { id: { in: ids }, kind: postcodeWatchKind },
    data: {
      kind: availableAlertKind, createdAt: now, readAt: null,
      title: "Paustik is in your area",
      body: "A kitchen is accepting orders in postal PIN " + postcode + ".",
    },
  })));
  return published.reduce((total, result) => total + result.count, 0);
}
