import { deliveryPoint } from "./customer-service-area";

type AddressComponent = { long_name?: string; short_name?: string; types?: string[] };
type GeocodeResult = { partial_match?: boolean; address_components?: AddressComponent[]; geometry?: { location?: { lat?: number; lng?: number } } };

// Reject partial or unrelated geocoder results. Postal centroids are estimates,
// never a substitute for the customer's saved drop-off pin during booking.
export function postcodeResultPoint(postcode: string, results: GeocodeResult[]) {
  for (const result of results) {
    if (result.partial_match) continue;
    const components = result.address_components ?? [];
    const country = components.find(c => c.types?.includes("country"))?.short_name;
    const code = components.find(c => c.types?.includes("postal_code"))?.long_name;
    if (country !== "IN" || code !== postcode) continue;
    const point = deliveryPoint({latitude:result.geometry?.location?.lat,longitude:result.geometry?.location?.lng});
    if (point) return point;
  }
  return null;
}
type Point = NonNullable<ReturnType<typeof deliveryPoint>>;
// Public landmarks in postal areas, rounded. Used only as a coarse estimate
// if the geocoder is not configured or fails. These are NOT an allowlist.
// Sources: government GIS / heritage records and MOIL hospital-network directory.
// 751018: https://ignca.gov.in/asi_reports/orkhurda020.pdf
// 751001: https://chti.rajbhasha.gov.in/pdf/hindi_tankan_bhn.pdf
// 751002: IGNCA OR/KDA/BSR-139 Panchanana–Akhandalamani Siva Temple
// 751006: https://www.moil.nic.in/userfiles/PAN%20INDIA%20NETOWRK_HOSPITALS_13-07-2025%282%29.pdf
const pilotReferencePoints: Readonly<Record<string, Point>> = {
  "751001": {latitude:20.2545,longitude:85.8381},
  "751002": {latitude:20.2461,longitude:85.8339},
  "751006": {latitude:20.2573,longitude:85.8467},
  "751018": {latitude:20.2447,longitude:85.8528},
};
export function postcodeReferencePoint(postcode:string) {
  return Object.hasOwn(pilotReferencePoints,postcode) ? pilotReferencePoints[postcode] : null;
}
const pending = new Map<string,{expires:number;result:Promise<Point|null>}>();

export async function locatePostcode(postcode: string): Promise<Point|null> {
  const key = process.env.GOOGLE_MAPS_GEOCODING_API_KEY;
  if (!/^[1-9][0-9]{5}$/.test(postcode)) return null;
  // No external lookup is needed for the verified pilot reference PINs.
  const reference = postcodeReferencePoint(postcode);
  if (reference) return reference;
  if (!key) return null;
  const cached = pending.get(postcode);
  if (cached && cached.expires > Date.now()) return cached.result;
  if (pending.size >= 128) pending.delete(pending.keys().next().value!);
  const result = (async () => {
    try {
      const params = new URLSearchParams({ components: "postal_code:" + postcode + "|country:IN", language:"en", key });
      const response = await fetch("https://maps.googleapis.com/maps/api/geocode/json?" + params, { cache:"no-store", signal:AbortSignal.timeout(4500) });
      if (!response.ok) return null;
      const data: {status?:string;results?:GeocodeResult[]} = await response.json();
      return data.status === "OK" && Array.isArray(data.results) ? postcodeResultPoint(postcode,data.results) : null;
    } catch { return null; }
  })();
  pending.set(postcode,{expires:Date.now()+5*60_000,result});
  return result;
}
