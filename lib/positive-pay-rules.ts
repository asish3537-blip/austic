// Pure integer-paise rules. No provider or database side-effects.
export const MAX_PAISE = 100_000_000; // explicit test-environment bound
export const POINTS_PER_RUPEE = 100;
export function paise(value: number) {
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_PAISE) throw Error("INVALID_PAISE");
  return value;
}
export function parseInr(value: string) {
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(value.trim())) throw Error("INVALID_AMOUNT");
  const [whole, fraction = ""] = value.trim().split(".");
  return paise(Number(whole) * 100 + Number(fraction.padEnd(2, "0")));
}
export function formatPaise(value: number) {
  return new Intl.NumberFormat("en-IN", {style:"currency",currency:"INR",minimumFractionDigits:2}).format(paise(value)/100);
}
export function redemptionQuote(input: { mealPaise:number; deliveryPaise:number; points:number; cashPaise:number; requestedPoints:number; requestedCashPaise:number }) {
  const meal = paise(input.mealPaise), delivery = paise(input.deliveryPaise);
  const pointsApplied = Math.min(paise(input.points), paise(input.requestedPoints), delivery);
  const total = paise(meal + delivery);
  const walletPaise = Math.min(paise(input.cashPaise), paise(input.requestedCashPaise), total-pointsApplied);
  return {mealPaise:meal, deliveryPaise:delivery, pointsApplied, pointsPaise:pointsApplied, walletPaise, gatewayPaise:total-pointsApplied-walletPaise};
}
export function earnedPoints(eligiblePaidPaise:number, pointsPerRupee:number) {
  return paise(Math.floor(paise(eligiblePaidPaise) * paise(pointsPerRupee) / 100));
}
export type PaySources = { points: number; walletPaise: number; gatewayPaise: number };
// Stable source order for cumulative refund allocation. This returns each source
// to itself and cannot over-credit or decrease a source as refunds accumulate.
// Product policy must explicitly approve the source order before live release.
export function refundAllocation(sources:PaySources, cumulativePaise:number) {
  const points=paise(sources.points), wallet=paise(sources.walletPaise), gateway=paise(sources.gatewayPaise);
  const total=paise(points+wallet+gateway), refund=paise(cumulativePaise);
  if(refund>total)throw Error("REFUND_EXCEEDS_PAYMENT");
  const gatewayPaise=Math.min(refund,gateway);
  const walletPaise=Math.min(refund-gatewayPaise,wallet);
  return {points:refund-gatewayPaise-walletPaise,walletPaise,gatewayPaise};
}
export function withdrawalCheck(input:{amountPaise:number;availablePaise:number;minimumPaise:number|null;feePaise:number}) {
  const amount = paise(input.amountPaise), available = paise(input.availablePaise), fee=paise(input.feePaise);
  if(input.minimumPaise===null||input.minimumPaise<=0)throw Error("MINIMUM_NOT_CONFIGURED");
  const minimum=paise(input.minimumPaise);
  if(amount<minimum)throw Error("BELOW_MINIMUM");
  const reservedPaise=paise(amount+fee);
  if(reservedPaise>available)throw Error("INSUFFICIENT_BALANCE");
  return {reservedPaise, remainingPaise:available-reservedPaise};
}
export type ReservationStatus="PROCESSING"|"PAID"|"FAILED"|"REVERSED";
export function reservedForStatus(amountPaise:number, status:ReservationStatus) {
  return status==="PROCESSING"||status==="PAID"?paise(amountPaise):0;
}
// Provider status must come from an authenticated/current receipt; never trust the client.
export function advanceReservation(current:ReservationStatus, verified:ReservationStatus):ReservationStatus {
  if(current==="FAILED"||current==="REVERSED") return current;
  if(current==="PAID") return verified==="REVERSED"?"REVERSED":current;
  return verified;
}
