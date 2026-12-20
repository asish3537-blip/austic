import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin } from "@/lib/http";
import { resolveGooglePin } from "@/lib/resolve-google-pin";
import { readBoundedBody } from "@/lib/request-body";

export async function POST(request: Request) {
  const denied = rejectCrossOrigin(request);
  if (denied) return denied;
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER" || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "Customer access required." }, { status: 403 });
  }
  const input = z.union([z.object({latitude:z.number().min(-90).max(90),longitude:z.number().min(-180).max(180)}),z.object({mapLink:z.string().trim().max(2048)})])
    .safeParse(await readBoundedBody(request,4096).then(JSON.parse).catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Invalid location." }, { status: 400 });
  const point = "mapLink" in input.data ? await resolveGooglePin(input.data.mapLink) : input.data;
  if (!point) return NextResponse.json({error:"Paste a Google Maps link for a dropped pin."},{status:400});
  const options = { headers:{"Cache-Control":"private, no-store"} };
  const key = process.env.GOOGLE_MAPS_GEOCODING_API_KEY;
  if (!key) return NextResponse.json({ ...point, cityLookupAvailable: false }, options);

  const params = new URLSearchParams({
    latlng: `${point.latitude},${point.longitude}`, language: "en", key,
  });
  try {
    const response = await fetch("https://maps.googleapis.com/maps/api/geocode/json?" + params, { cache: "no-store", signal: AbortSignal.timeout(4500) });
    const data: { results?: { address_components?: { long_name: string; short_name: string; types: string[] }[] }[] } = await response.json();
    const parts = data.results?.[0]?.address_components ?? [];
    const identify = (name: string) => parts.find(part => part.types.includes(name))?.long_name;
    const country = parts.find(part => part.types.includes("country"))?.short_name;
    const city = identify("locality") ?? identify("postal_town");
    if (!response.ok || country !== "IN" || !city) return NextResponse.json({ ...point, cityLookupAvailable: false }, options);
    return NextResponse.json({ ...point, cityLookupAvailable: true, city, locality: identify("sublocality") ?? "", pinCode: identify("postal_code") ?? "" }, options);
  } catch {
    return NextResponse.json({ ...point, cityLookupAvailable: false }, options);
  }
}
