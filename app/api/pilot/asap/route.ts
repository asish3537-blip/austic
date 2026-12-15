import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { asapDistanceAllowed } from "@/lib/asap-rules";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin } from "@/lib/http";
import { distanceMeters } from "@/lib/marketplace-rules";
import { publicPilotEnabled } from "@/lib/pilot-catalog";
import { prisma } from "@/lib/prisma";

const headers = { "Cache-Control": "private, no-store" };
const point = z.object({
  city: z.string().trim().min(2).max(80),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
const booking = z.object({ requestKey: z.string().uuid(), pickup: point, dropoff: point });

export async function POST(request: Request) {
  const denied = rejectCrossOrigin(request);
  if (denied) return denied;
  if (!publicPilotEnabled()) return NextResponse.json({ error: "Practice booking is closed." }, { status: 403, headers });
  const user = await getCurrentUser();
  if (user?.status !== "ACTIVE") return NextResponse.json({ error: "Sign in to book a practice parcel." }, { status: 401, headers });

  const body = await request.text();
  if (body.length > 2048) return NextResponse.json({ error: "Practice booking is too large." }, { status: 413, headers });
  let payload: unknown;
  try { payload = JSON.parse(body); } catch {
    return NextResponse.json({ error: "Check the practice booking details." }, { status: 400, headers });
  }
  const result = booking.safeParse(payload);
  if (!result.success) return NextResponse.json({ error: "Enter a city and valid coordinates for both points." }, { status: 400, headers });

  const { requestKey, pickup, dropoff } = result.data;
  const meters = Math.round(distanceMeters(pickup, dropoff));
  if (!asapDistanceAllowed(meters, "practice")) {
    return NextResponse.json({ error: "Choose practice points at least 20 metres apart." }, { status: 400, headers });
  }
  try {
    const workspace = await prisma.pilotWorkspace.upsert({ where: { ownerId: user.id }, create: { ownerId: user.id }, update: {} });
    const order = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"pilot-workspace:" + workspace.id},0))`;
      const workspaceId = workspace.id;
      const existing = await tx.pilotOrder.findUnique({ where: { workspaceId_requestKey: { workspaceId, requestKey } } });
      if (existing) return existing.status === "PRACTICE_PARCEL_PLACED" ? existing : null;

      const today = new Date(Date.now() - 86_400_000);
      if (await tx.pilotOrder.count({ where: { workspaceId, createdAt: { gte: today } } }) >= 60) return null;

      return tx.pilotOrder.create({
        data: {
          workspaceId, requestKey, quantity: 1, amountPaise: 0,
          status: "PRACTICE_PARCEL_PLACED", paymentStatus: "SIMULATED",
          snapshot: { pickupCity: pickup.city, dropoffCity: dropoff.city, meters },
          pickupCode: String(randomInt(1000, 10000)), deliveryCode: String(randomInt(1000, 10000)),
          events: [{ status: "PRACTICE_PARCEL_PLACED", at: new Date().toISOString() }],
        },
      });
    });
    if (!order) return NextResponse.json({ error: "Practice booking limit reached or the reference was already used." }, { status: 409, headers });
    return NextResponse.json({ reference: order.id, route: order.snapshot }, { status: 201, headers });
  } catch {
    return NextResponse.json({ error: "Could not save the practice parcel. Try again." }, { status: 503, headers });
  }
}
