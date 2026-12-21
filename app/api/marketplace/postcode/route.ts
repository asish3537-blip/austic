import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin, serviceUnavailable } from "@/lib/http";
import { postcodeOperational, postcodePattern, postcodeWatchExists, savePostcodeWatch } from "@/lib/postcode-availability";
import { readBoundedBody } from "@/lib/request-body";

const headers = { "Cache-Control": "private, no-store" };
const postcodeSchema = z.string().regex(postcodePattern);

export async function GET(request: Request) {
  const postcode = postcodeSchema.safeParse(new URL(request.url).searchParams.get("postcode"));
  if (!postcode.success) return NextResponse.json({ error: "Enter a valid six-digit postal PIN code." }, { status: 400, headers });
  try {
    const [operational, user] = await Promise.all([postcodeOperational(postcode.data), getCurrentUser()]);
    const canRequest = user?.role === "CUSTOMER" && user.status === "ACTIVE";
    const watching = canRequest && await postcodeWatchExists(user.id, postcode.data);
    return NextResponse.json({ operational, canRequest, watching }, { headers });
  } catch { return serviceUnavailable(); }
}

export async function POST(request: Request) {
  const blocked = rejectCrossOrigin(request);
  if (blocked) return blocked;
  const user = await getCurrentUser();
  if (user?.role !== "CUSTOMER" || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "Sign in as a customer to save an alert." }, { status: 403, headers });
  }
  const body = z.object({ postcode: postcodeSchema, enabled: z.boolean() }).safeParse(
    await readBoundedBody(request, 256).then(JSON.parse).catch(() => null)
  );
  if (!body.success) return NextResponse.json({ error: "Enter a valid six-digit postal PIN code." }, { status: 400, headers });
  try {
    const result = await savePostcodeWatch(user.id, body.data.postcode, body.data.enabled);
    if (result === "limit") return NextResponse.json({ error: "You can follow up to five postal PIN codes." }, { status: 409, headers });
    return NextResponse.json({ watching: result === "saved", operational: result === "operational" }, { headers });
  } catch { return serviceUnavailable(); }
}
