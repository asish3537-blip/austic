import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin, serviceUnavailable } from "@/lib/http";
import { postcodeCoverage, postcodePattern, postcodeWatchExists, savePostcodeWatch } from "@/lib/postcode-availability";
import { readBoundedBody } from "@/lib/request-body";

const headers = { "Cache-Control": "private, no-store" };
const postcodeSchema = z.string().regex(postcodePattern);

export async function GET(request: Request) {
  const postcode = postcodeSchema.safeParse(new URL(request.url).searchParams.get("postcode"));
  if (!postcode.success) return NextResponse.json({ error: "Enter a valid six-digit postal PIN code." }, { status: 400, headers });
  try {
    const user = await getCurrentUser();
    const canRequest = user?.role === "CUSTOMER" && user.status === "ACTIVE";
    const [coverage, watching] = await Promise.all([postcodeCoverage(postcode.data,canRequest ? user.id : undefined),canRequest && postcodeWatchExists(user.id, postcode.data)]);
    return NextResponse.json({ ...coverage, canRequest, watching }, { headers });
  } catch { return serviceUnavailable(); }
}

export async function POST(request: Request) {
  const blocked = rejectCrossOrigin(request);
  if (blocked) return blocked;
  const user = await getCurrentUser();
  if (user?.role !== "CUSTOMER" || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "Sign in as a customer to save an alert." }, { status: 403, headers });
  }
  const body = z.union([z.object({ postcode: postcodeSchema, enabled: z.boolean() }),z.object({action:z.literal("check"),postcode:postcodeSchema,latitude:z.number().min(-90).max(90),longitude:z.number().min(-180).max(180)})]).safeParse(
    await readBoundedBody(request, 256).then(JSON.parse).catch(() => null)
  );
  if (!body.success) return NextResponse.json({ error: "Enter a valid six-digit postal PIN code." }, { status: 400, headers });
  try {
    if ("action" in body.data) {
      const [coverage,watching] = await Promise.all([postcodeCoverage(body.data.postcode,user.id,body.data),postcodeWatchExists(user.id,body.data.postcode)]);
      return NextResponse.json({...coverage,watching,canRequest:true},{headers});
    }
    const result = await savePostcodeWatch(user.id, body.data.postcode, body.data.enabled);
    if (result === "limit") return NextResponse.json({ error: "You can follow up to five postal PIN codes." }, { status: 409, headers });
    return NextResponse.json({ watching: result === "saved", operational: result === "operational" }, { headers });
  } catch { return serviceUnavailable(); }
}
