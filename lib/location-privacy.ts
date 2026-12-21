// Exact destinations are private until the authorised courier needs that leg.
// The dispatch engine still uses the original points for eligibility and geofencing.
type Access = { pickup: boolean; dropoff: boolean };
type Address = {
  addressLine1: string; addressLine2?: string | null; locality: string; city: string; pinCode: string;
  latitude: { toString(): string } | number | null; longitude: { toString(): string } | number | null;
};
export function mealLocationAccess(assignedToViewer: boolean, deliveryStatus: string, orderStatus: string): Access {
  const active = assignedToViewer && !["DELIVERED", "FAILED", "CANCELLED"].includes(orderStatus);
  return { pickup: active && deliveryStatus === "GOING_TO_PICKUP", dropoff: active && deliveryStatus === "OUT_FOR_DELIVERY" };
}
export function asapLocationAccess(role: "owner" | "offer" | "courier" | "admin", status: string): Access {
  const own = role === "owner" || role === "admin";
  return { pickup: own || (role === "courier" && status === "ACCEPTED"), dropoff: own || (role === "courier" && status === "PICKED_UP") };
}
export function schoolPickupAccess(approvedAssigned: boolean, accepted: boolean, status: string) {
  return approvedAssigned && accepted && ["CONFIRMED", "READY"].includes(status);
}
export function projectMealLocations(kitchen: Address & { name: string }, customer: Address, access: Access) {
  const full = (a: Address) => [a.addressLine1, a.addressLine2, a.locality, a.city, a.pinCode].filter(Boolean).join(", ");
  const area = (a: Address) => [a.locality, a.city].filter(Boolean).join(", ");
  const nav = (a: Address) => a.latitude !== null && a.longitude !== null ? `${a.latitude},${a.longitude}` : full(a);
  return {
    pickup: kitchen.name + " · " + (access.pickup ? full(kitchen) : area(kitchen)),
    dropoff: access.dropoff ? full(customer) : area(customer),
    pickupNavigation: access.pickup ? nav(kitchen) : null,
    dropoffNavigation: access.dropoff ? nav(customer) : null,
  };
}
export function approximateDistanceKm(km: number): number;
export function approximateDistanceKm(km: number | null): number | null;
export function approximateDistanceKm(km: number | null): number | null {
  return km === null ? null : Math.ceil(Math.max(0, km));
}
