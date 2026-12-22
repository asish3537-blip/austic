import { distanceMeters } from "./marketplace-rules";
import { validMapPoint, type MapPoint } from "./google-maps";

export const LIVE_ROUTE_FRESH_MS = 120_000;
export const LIVE_ROUTE_POLL_MS = 20_000;
type Audience = "MOTHER" | "CUSTOMER";
type Fix = MapPoint & { accuracyMeters: number; updatedAt: Date };
type Input = {
  audience: Audience; optedAudience: string | null; deliveryStatus: string | null;
  orderStatus: string; pickupAt: Date | null; assigned: boolean; activeJobs: number;
  consent: boolean; fix: Fix | null; kitchen: MapPoint | null; destination: MapPoint | null;
};
export function liveDeliveryLeg(input: Input, now = Date.now()) {
  const terminal = ["DELIVERED", "CANCELLED", "FAILED"].includes(input.orderStatus);
  const correctLeg = input.audience === "MOTHER"
    ? input.deliveryStatus === "GOING_TO_PICKUP" && input.orderStatus === "DELIVERY_ASSIGNED"
    : input.deliveryStatus === "OUT_FOR_DELIVERY" && input.orderStatus === "OUT_FOR_DELIVERY" && Boolean(input.pickupAt);
  if (terminal || !correctLeg || !input.assigned || input.activeJobs !== 1 || !input.consent ||
      input.optedAudience !== input.audience || !input.fix || !input.destination ||
      !validMapPoint(input.fix) || !validMapPoint(input.destination) ||
      !Number.isFinite(input.fix.accuracyMeters) || input.fix.accuracyMeters <= 0 || input.fix.accuracyMeters > 50) return null;
  const age = now - input.fix.updatedAt.getTime();
  if (!Number.isFinite(age) || age < 0 || age > LIVE_ROUTE_FRESH_MS) return null;
  // The customer's map must not expose the kitchen's address or a fix obtained before pickup.
  if (input.audience === "CUSTOMER" && (!input.kitchen || !validMapPoint(input.kitchen) ||
      input.fix.updatedAt.getTime() < input.pickupAt!.getTime() ||
      distanceMeters(input.fix,input.kitchen) <= 200 + input.fix.accuracyMeters)) return null;
  const metres = distanceMeters(input.fix,input.destination);
  return { rider: { latitude: input.fix.latitude, longitude: input.fix.longitude },
    destination: input.destination, updatedAt: input.fix.updatedAt.toISOString(),
    distanceKm: Math.round(metres/100)/10,
    nearby: metres + input.fix.accuracyMeters <= 300 };
}
