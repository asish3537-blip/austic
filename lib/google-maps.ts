export type MapPoint = { latitude: number; longitude: number };
export function validMapPoint(p: MapPoint) { return Number.isFinite(p.latitude) && Number.isFinite(p.longitude) && Math.abs(p.latitude) <= 90 && Math.abs(p.longitude) <= 180; }
const coordinate = (p: MapPoint) => `${p.latitude.toFixed(6)},${p.longitude.toFixed(6)}`;
export function googleMapUrl(point: MapPoint) {
  return validMapPoint(point) ? "https://www.google.com/maps/search/?" + new URLSearchParams({ api: "1", query: coordinate(point) }) : null;
}
export function googleDirectionsUrl(destination: MapPoint, origin?: MapPoint) {
  return validMapPoint(destination) && (!origin || validMapPoint(origin)) ? "https://www.google.com/maps/dir/?" + new URLSearchParams({ api: "1", destination: coordinate(destination), ...(origin ? { origin: coordinate(origin) } : {}), travelmode: "driving", dir_action: "navigate" }) : null;
}

export function googleAddressUrl(address: string) {
  return "https://www.google.com/maps/search/?" + new URLSearchParams({api:"1", query:address});
}

export function googlePinFromUrl(link: string): MapPoint | null {
  let url: URL;
  try { url = new URL(link); } catch { return null; }
  if (url.protocol !== "https:" || !["google.com", "www.google.com", "maps.google.com"].includes(url.hostname)) return null;
  if (url.hostname !== "maps.google.com" && !/^\/maps(?:\/|$)/.test(url.pathname)) return null;
  const query = url.searchParams.get("query") ?? url.searchParams.get("q") ?? "";
  const coordinates = query.match(/^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/)
    ?? url.pathname.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)(?:!|$)/);
  if (!coordinates) return null;
  const point = {latitude:Number(coordinates[1]),longitude:Number(coordinates[2])};
  return validMapPoint(point) ? point : null;
}
