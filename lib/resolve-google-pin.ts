import { googlePinFromUrl, isShortGoogleMapsLink, parseGoogleMapsLink } from "./google-maps";

export async function resolveGooglePin(value: string) {
  let url = parseGoogleMapsLink(value);
  if (!url) return null;
  // Follow only recognized Maps share URLs. Never issue a request to a host
  // supplied by an unvalidated redirect.
  const signal = AbortSignal.timeout(5000);
  for (let hop = 0; hop < 4; hop++) {
    const point = googlePinFromUrl(url.href);
    if (point) return point;
    if (!isShortGoogleMapsLink(url)) return null;
    url.search = "";
    url.hash = "";
    const response = await fetch(url, { redirect: "manual", cache: "no-store", signal }).catch(() => null);
    if (!response || ![301, 302, 303, 307, 308].includes(response.status)) return null;
    const location = response.headers.get("location");
    if (!location) return null;
    try { url = parseGoogleMapsLink(new URL(location, url).href); }
    catch { return null; }
    if (!url) return null;
  }
  return googlePinFromUrl(url.href);
}
