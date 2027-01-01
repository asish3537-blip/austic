export type MapPoint = { latitude: number; longitude: number };
export function validMapPoint(p: MapPoint) { return Number.isFinite(p.latitude) && Number.isFinite(p.longitude) && Math.abs(p.latitude) <= 90 && Math.abs(p.longitude) <= 180; }
const coordinate = (p: MapPoint) => `${p.latitude.toFixed(6)},${p.longitude.toFixed(6)}`;
export function googleMapUrl(point: MapPoint) {
  return validMapPoint(point) ? "https://www.google.com/maps/search/?" + new URLSearchParams({ api: "1", query: coordinate(point) }) : null;
}
export function googleDirectionsUrl(destination: MapPoint, origin?: MapPoint) {
  return validMapPoint(destination) && (!origin || validMapPoint(origin)) ? "https://www.google.com/maps/dir/?" + new URLSearchParams({ api: "1", destination: coordinate(destination), ...(origin ? { origin: coordinate(origin) } : {}), travelmode: "driving", dir_action: "navigate" }) : null;
}

/** Embed directions only with an explicitly configured, referrer-restricted public key. */
export function googleDirectionsEmbedUrl(destination:MapPoint,origin:MapPoint,key?:string){
 if(!key?.trim()||!validMapPoint(origin)||!validMapPoint(destination))return null;
 return "https://www.google.com/maps/embed/v1/directions?"+new URLSearchParams({key:key.trim(),origin:coordinate(origin),destination:coordinate(destination),mode:"driving"});
}

export function googleAddressUrl(address: string) {
  return "https://www.google.com/maps/search/?" + new URLSearchParams({api:"1", query:address});
}

const mapsHosts = new Set(["google.com", "www.google.com", "maps.google.com", "google.co.in", "www.google.co.in", "maps.google.co.in"]);
const shortMapsPaths = new Map([
  ["maps.app.goo.gl", /^\/[A-Za-z0-9_-]+\/?$/],
  ["goo.gl", /^\/maps\/[A-Za-z0-9_-]+\/?$/],
]);

export function parseGoogleMapsLink(value: string): URL | null {
  // Android Share can include an address and a link on separate lines.
  const link = value.trim().match(/https:\/\/[^\s<>"']+/gi)?.map(part => part.replace(/[)\]}>.,]+$/, "")) ?? [];
  for (const part of link) {
    let url: URL;
    try { url = new URL(part); } catch { continue; }
    if (url.protocol !== "https:" || url.port || url.username || url.password) continue;
    if (shortMapsPaths.get(url.hostname)?.test(url.pathname)) return url;
    if (mapsHosts.has(url.hostname)
      && (/^\/maps(?:\/|$)/.test(url.pathname) || (url.hostname.startsWith("maps.") && url.pathname === "/"))) return url;
  }
  return null;
}

export function isShortGoogleMapsLink(url: URL) {
  return shortMapsPaths.get(url.hostname)?.test(url.pathname) === true;
}

export function googlePinFromUrl(value: string): MapPoint | null {
  const url = parseGoogleMapsLink(value);
  if (!url || isShortGoogleMapsLink(url)) return null;
  let path = url.pathname;
  try { path = decodeURIComponent(path); } catch { return null; }
  const decimalPair = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/;
  // A directions link may contain several pins. Use only its explicit destination.
  const isRoute = /\/maps\/dir(?:\/|$)/.test(path);
  const data = path + "!" + (url.searchParams.get("data") ?? "");
  const query = isRoute ? (url.searchParams.get("destination") ?? url.searchParams.get("daddr")) :
    (url.searchParams.get("query") ?? url.searchParams.get("q"));
  const place = isRoute ? null : path.match(/\/maps\/(?:place|search)\/([^/]+)/)?.[1];
  const droppedPin = !isRoute ? data.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)(?=[!/]|$)/) : null;
  // Camera coordinates after /@ are intentionally ignored. They can be far
  // from the recipient's pin, especially for place pages and directions.
  const coordinates = query?.match(decimalPair) ?? place?.match(decimalPair) ?? droppedPin;
  if (!coordinates) return null;
  const point = { latitude: Number(coordinates[1]), longitude: Number(coordinates[2]) };
  return validMapPoint(point) ? point : null;
}
