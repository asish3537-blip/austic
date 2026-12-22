import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin, serviceUnavailable } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { distanceMeters } from "@/lib/marketplace-rules";
import { isDeliveryNearby, nearbyDeliveryBody, nearbyDeliveryTitle } from "@/lib/delivery-proximity";
import { after } from "next/server";
import { sendPendingPush } from "@/lib/web-push";

export const runtime = "nodejs";
const fixSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracyMeters: z.number().positive().max(50),
  sharingConsent: z.literal(true),
  shareAudience: z.enum(["MOTHER", "CUSTOMER"]).optional(),
});

export async function POST(request: Request, context: { params: Promise<{ deliveryId: string }> }) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const user = await getCurrentUser();
  if (!user || user.role !== "DELIVERY_AGENT" || user.status !== "ACTIVE") return NextResponse.json({ error: "An active delivery account is required." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Start location sharing from your delivery task." }, { status: 400 }); }
  const parsed = fixSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Location sharing needs your consent, a valid GPS position and accuracy within 50 metres." }, { status: 400 });
  const { deliveryId } = await context.params;
  try {
    const agent = await prisma.deliveryAgentProfile.findUnique({ where: { userId: user.id }, select: { id: true, verificationStatus: true } });
    if (!agent || agent.verificationStatus !== "APPROVED") return NextResponse.json({ error: "Your delivery partner application still needs approval." }, { status: 403 });
    const delivery = await prisma.delivery.findFirst({ where: { id: deliveryId, agentId: agent.id }, select: { id: true, status: true, currentLatitude: true, currentLongitude: true, locationUpdatedAt: true } });
    if (!delivery || ["DELIVERED", "FAILED", "CANCELLED"].includes(delivery.status)) return NextResponse.json({ error: "This delivery is closed or not assigned to your account." }, { status: 404 });
    const now = new Date();
    if (delivery.locationUpdatedAt && now.getTime() - delivery.locationUpdatedAt.getTime() < 5000) return NextResponse.json({ error: "Location update received. Wait a few seconds before sending the next one." }, { status: 429 });
    if (delivery.currentLatitude !== null && delivery.currentLongitude !== null && delivery.locationUpdatedAt) {
      const elapsedSeconds = (now.getTime() - delivery.locationUpdatedAt.getTime()) / 1000;
      const distance = distanceMeters({ latitude: Number(delivery.currentLatitude), longitude: Number(delivery.currentLongitude) }, parsed.data);
      if (elapsedSeconds > 0 && distance / elapsedSeconds > 55) return NextResponse.json({ error: "That GPS update moved too far to verify. Try again after your location settles." }, { status: 400 });
    }
    const result = await prisma.$transaction(async tx => {
      const saved = await tx.delivery.updateMany({ where: { id: delivery.id, agentId: agent.id, locationUpdatedAt: delivery.locationUpdatedAt, status: delivery.status }, data: {
        currentLatitude: parsed.data.latitude,
        currentLongitude: parsed.data.longitude,
        currentAccuracyMeters: parsed.data.accuracyMeters,
        locationUpdatedAt: now,
        locationConsentAt: delivery.locationUpdatedAt ? undefined : now,
        liveLocationAudience: (delivery.status === "GOING_TO_PICKUP" && parsed.data.shareAudience === "MOTHER") || (delivery.status === "OUT_FOR_DELIVERY" && parsed.data.shareAudience === "CUSTOMER") ? parsed.data.shareAudience : null,
      } });
      if (!saved.count || delivery.status !== "OUT_FOR_DELIVERY") return { saved: saved.count, customerId: null };
      const active = await tx.delivery.findFirst({ where: { id: delivery.id, status: "OUT_FOR_DELIVERY", order: { status: "OUT_FOR_DELIVERY", orderNumber: { not: { startsWith: "TEST-LIFE-" } }, customer: { status: "ACTIVE" } } }, select: { order: { select: {
        id: true, customerId: true, policySnapshot: true, address: { select: { latitude: true, longitude: true } },
      } } } });
      const order = active?.order;
      const snapshot = order?.policySnapshot;
      if (!order || order.address.latitude === null || order.address.longitude === null ||
          (snapshot && typeof snapshot === "object" && "testRecord" in snapshot && snapshot.testRecord === true) ||
          !isDeliveryNearby(parsed.data, { latitude: Number(order.address.latitude), longitude: Number(order.address.longitude) })) return { saved: 1, customerId: null };
      // The location update holds the delivery row lock until the alert has been recorded.
      const key = { userId: order.customerId, entityId: order.id, kind: "DELIVERY", title: nearbyDeliveryTitle };
      if (await tx.notification.findFirst({ where: key, select: { id: true } })) return { saved: 1, customerId: null };
      await tx.notification.create({ data: { ...key, body: nearbyDeliveryBody, emailPending: false } });
      return { saved: 1, customerId: order.customerId };
    });
    if (!result.saved) return NextResponse.json({ error: "The delivery location changed. Try again with a fresh GPS fix." }, { status: 409 });
    if (result.customerId) { const customerId = result.customerId; after(() => sendPendingPush([customerId])); }
    return NextResponse.json({ saved: true, updatedAt: now.toISOString() });
  } catch (error) {
    console.error("Paustik courier location update failed.", error instanceof Error ? error.name : "unknown error");
    return serviceUnavailable();
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ deliveryId: string }> }) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const user = await getCurrentUser();
  if (!user || user.role !== "DELIVERY_AGENT" || user.status !== "ACTIVE") return NextResponse.json({ error: "An active delivery account is required." }, { status: 403 });
  const { deliveryId } = await context.params;
  try {
    const agent = await prisma.deliveryAgentProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
    if (!agent) return NextResponse.json({ error: "Delivery partner profile not found." }, { status: 404 });
    const result = await prisma.delivery.updateMany({
      where: { id: deliveryId, agentId: agent.id, status: { notIn: ["DELIVERED", "FAILED", "CANCELLED"] } },
      data: { currentLatitude: null, currentLongitude: null, currentAccuracyMeters: null, locationUpdatedAt: null, locationConsentAt: null, liveLocationAudience: null },
    });
    if (!result.count) return NextResponse.json({ error: "This delivery is closed or not assigned to your account." }, { status: 404 });
    return NextResponse.json({ stopped: true });
  } catch (error) {
    console.error("Paustik courier location sharing stop failed.", error instanceof Error ? error.name : "unknown error");
    return serviceUnavailable();
  }
}
