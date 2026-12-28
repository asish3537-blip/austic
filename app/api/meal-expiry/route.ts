import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { processWeeklyMealDeadlines } from "@/lib/weekly-meal-deadlines";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const expected = process.env.CRON_SECRET;
  if (!expected) return NextResponse.json({ error: "Scheduled cleanup needs CRON_SECRET." }, { status: 503 });
  const actual = request.headers.get("authorization") ?? "";
  const token = "Bearer " + expected;
  if (Buffer.byteLength(actual) !== Buffer.byteLength(token) || !timingSafeEqual(Buffer.from(actual), Buffer.from(token))) return NextResponse.json({ error: "Unauthorized meal expiry request" }, { status: 401 });
  try {
    const expired = await processWeeklyMealDeadlines(new Date(), undefined, true);
    return NextResponse.json({checked:true,expired},{headers:{"Cache-Control":"no-store"}});
  } catch {
    console.error("Meal expiry check failed");
    return NextResponse.json({checked:false},{status:503});
  }
}
