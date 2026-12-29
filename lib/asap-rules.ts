export const ASAP_LIMIT_CM = [30, 25, 20] as const;
export const ASAP_MAX_GRAMS = 5000;
export const ASAP_MAX_METERS = 20000;
export const ASAP_MAX_KM = ASAP_MAX_METERS / 1000;
export const ASAP_INITIAL_RUPEES = 29;
export const ASAP_MAX_RUPEES = 29;
export const ASAP_LEGACY_MAX_RUPEES = 299;
export const ASAP_MIN_METERS = 20;

export function asapDistanceAllowed(meters: number, mode: "live" | "practice" = "live") {
  return Number.isFinite(meters) && meters >= ASAP_MIN_METERS &&
    (mode === "practice" || meters <= ASAP_MAX_METERS);
}

export const ASAP_OFFER_MS = 120_000;
export const ASAP_CARRYING_STATES = ["ACCEPTED", "PICKED_UP"];

export function asapParcelFits(sizeCm: number[], grams: number) {
  return sizeCm.length === 3 && [...sizeCm].sort((a, b) => b - a).every((side, index) =>
    Number.isInteger(side) && side > 0 && side <= ASAP_LIMIT_CM[index]) &&
    Number.isInteger(grams) && grams > 0 && grams <= ASAP_MAX_GRAMS;
}

export function asapVehicleAllowed(vehicle: string) {
  return /^(?:motorcycle|scooter|bike|motorbike)$/i.test(vehicle.trim());
}

export function validTiffinWeight(grams:number){
  return Number.isSafeInteger(grams)&&grams>=1&&grams<=ASAP_MAX_GRAMS;
}
