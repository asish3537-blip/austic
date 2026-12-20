import { googlePinFromUrl } from "./google-maps";

export async function resolveGooglePin(value: string) {
  const point = googlePinFromUrl(value);
  if (point || !/^https:\/\/maps\.app\.goo\.gl\/[A-Za-z0-9]+(?:\?[^#]*)?$/.test(value)) return point;
  const shortLink = new URL(value);
  shortLink.search = "";
  const response = await fetch(shortLink, {redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(5000)}).catch(() => null);
  return googlePinFromUrl(response?.headers.get("location") ?? "");
}
