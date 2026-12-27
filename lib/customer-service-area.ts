import { CUSTOMER_DELIVERY_RADIUS_METERS, distanceMeters } from "./marketplace-rules";

export type DeliveryPoint = { latitude: unknown; longitude: unknown; marketplaceRadiusMeters?: number };

export function deliveryPoint(value: DeliveryPoint | null | undefined) {
  if (value?.latitude == null || value.longitude == null || value.latitude === "" || value.longitude === "") return null;
  const latitude = Number(value.latitude), longitude = Number(value.longitude);
  return Number.isFinite(latitude) && Math.abs(latitude) <= 90 &&
    Number.isFinite(longitude) && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}

// Use saved coordinates, not labels or postal boundaries, for every customer booking.
export function customerDeliveryDistance(first: DeliveryPoint, second: DeliveryPoint): number | null {
  const a = deliveryPoint(first), b = deliveryPoint(second);
  return a && b ? distanceMeters(a, b) : null;
}

export function kitchenDeliveryRadius(kitchen: Pick<DeliveryPoint,"marketplaceRadiusMeters">) {
  const radius = kitchen.marketplaceRadiusMeters ?? CUSTOMER_DELIVERY_RADIUS_METERS;
  return Number.isFinite(radius) ? Math.max(5000, Math.min(radius, CUSTOMER_DELIVERY_RADIUS_METERS)) : 5000;
}

export function withinCustomerDeliveryArea(first: DeliveryPoint, second: DeliveryPoint) {
  const distance = customerDeliveryDistance(first, second);
  return distance !== null && Number.isFinite(distance) && distance <= Math.min(kitchenDeliveryRadius(first), kitchenDeliveryRadius(second));
}

// DB prefilter only. Every result must still pass the exact spherical distance check.
export function customerDeliveryBounds(point: { latitude: number; longitude: number }) {
  const angular = CUSTOMER_DELIVERY_RADIUS_METERS / 6371000;
  const degrees = angular * 180 / Math.PI + 1e-8;
  const latitude = { gte: Math.max(-90, point.latitude - degrees), lte: Math.min(90, point.latitude + degrees) };
  if (latitude.gte === -90 || latitude.lte === 90) return { latitude };
  const span = Math.asin(Math.min(1, Math.sin(angular) / Math.cos(point.latitude * Math.PI / 180))) * 180 / Math.PI + 1e-8;
  const west = point.longitude - span, east = point.longitude + span;
  if (west < -180) return { latitude, OR: [{ longitude: { gte: west + 360 } }, { longitude: { lte: east } }] };
  if (east > 180) return { latitude, OR: [{ longitude: { gte: west } }, { longitude: { lte: east - 360 } }] };
  return { latitude, longitude: { gte: west, lte: east } };
}
