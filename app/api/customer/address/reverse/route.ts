import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin } from "@/lib/http";

export async function POST(request: Request) {
  const denied = rejectCrossOrigin(request);
  if (denied) return denied;
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER" || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "Customer access required." }, { status: 403 });
  }
  const key = process.env.GOOGLE_MAPS_GEOCODING_API_KEY;
  if (!key) return NextResponse.json({ cityLookupAvailable: false });

  const point = z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) })
    .safeParse(await request.json().catch(() => null));
  if (!point.success) return NextResponse.json({ error: "Invalid location." }, { status: 400 });

  const params = new URLSearchParams({
    latlng: `${point.data.latitude},${point.data.longitude}`, language: "en", key,
  });
  try {
    const response = await fetch("https://maps.googleapis.com/maps/api/geocode/json?" + params, { cache: "no-store", signal: AbortSignal.timeout(4500) });
    const data: { results?: { address_components?: { long_name: string; short_name: string; types: string[] }[] }[] } = await response.json();
    const parts = data.results?.[0]?.address_components ?? [];
    const identify = (name: string) => parts.find(part => part.types.includes(name))?.long_name;
    const country = parts.find(part => part.types.includes("country"))?.short_name;
    const city = identify("locality") ?? identify("postal_town");
    if (!response.ok || country !== "IN" || !city) return NextResponse.json({ cityLookupAvailable: false });
    return NextResponse.json({ cityLookupAvailable: true, city, locality: identify("sublocality") ?? "", pinCode: identify("postal_code") ?? "" });
  } catch {
    return NextResponse.json({ cityLookupAvailable: false });
  }
}
