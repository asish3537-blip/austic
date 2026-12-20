import { distanceMeters } from "./marketplace-rules";

export const nearbyDeliveryTitle = "Your rider is nearby";
export const nearbyDeliveryBody = "Keep your delivery code ready and open tracking for the latest position.";
export const nearbyDeliveryRadiusMeters = 300;

type Point = { latitude: number; longitude: number };

export function isDeliveryNearby(fix: Point & { accuracyMeters: number }, dropoff: Point) {
  return fix.accuracyMeters > 0 && fix.accuracyMeters <= 50 &&
    distanceMeters(fix, dropoff) + fix.accuracyMeters <= nearbyDeliveryRadiusMeters;
}
