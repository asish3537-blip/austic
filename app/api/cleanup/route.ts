import { reconcilePendingPartnerPayouts } from "@/lib/partner-payout-transfer";
import { publishPostcodeAlerts } from "@/lib/postcode-availability";
import { closeFinishedMealPlans } from "@/lib/meal-plan-lifecycle";
import { processWeeklyMealDeadlines } from "@/lib/weekly-meal-deadlines";
import { reconcilePendingOrderRefunds } from "@/lib/order-source-refund";
import {remindMealParticipants,remindRiders} from "@/lib/advance-delivery";
import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { expireOverdueOrders } from "@/lib/overdue-orders";
import { flagLateSchoolTiffins } from "@/lib/scoofoo";
import { sendPendingOrderEmails } from "@/lib/order-email";
import { sendSonaliAvailabilityAlerts } from "@/lib/sonali-availability";
import { prisma } from "@/lib/prisma";
import { receiveWhatsappSupportWebhook, verifyWhatsappSupportWebhook } from "@/lib/whatsapp-support-webhook";

function isWhatsappWebhook(request: Request) {
  const url = new URL(request.url);
  return url.pathname === "/api/whatsapp/support" || url.searchParams.get("handler") === "whatsapp-support";
}

export async function POST(request: Request) {
  if (isWhatsappWebhook(request)) return receiveWhatsappSupportWebhook(request);
  return new Response(null, {status:405,headers:{Allow:"GET"}});
}

export async function GET(request: Request) {
  if (isWhatsappWebhook(request)) return verifyWhatsappSupportWebhook(request);
  if (process.env.VERCEL_ENV === "preview") return NextResponse.json({error:"Scheduled operations are disabled on previews."},{status:403});
  const expected = process.env.CRON_SECRET;
  if (!expected) return NextResponse.json({ error: "Scheduled cleanup needs CRON_SECRET." }, { status: 503 });
  const actual = request.headers.get("authorization") ?? "";
  const token = "Bearer " + expected;
  if (Buffer.byteLength(actual) !== Buffer.byteLength(token) || !timingSafeEqual(Buffer.from(actual), Buffer.from(token))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const expiredWeeklyMeals = await processWeeklyMealDeadlines().catch(() => {
    console.error("Paustik weekly deadline check was incomplete.");
    return null;
  });
  const refunds = await reconcilePendingOrderRefunds().catch(() => null);
  await reconcilePendingPartnerPayouts().catch(() => console.error("Paustik payout status check will retry."));
  if (!refunds || refunds.some(result => result.status === "rejected")) console.error("Paustik refund reconciliation will retry.");
  if (new URL(request.url).searchParams.get("handler") === "sattu-alerts") {
    const outcomes = await Promise.allSettled([sendSonaliAvailabilityAlerts(), sendPendingOrderEmails(), publishPostcodeAlerts()]);
    if (outcomes.some(result => result.status === "rejected")) console.error("Paustik scheduled notification or email check was incomplete.");
    const finishedMealPlans = await closeFinishedMealPlans(prisma);
    return NextResponse.json({ checked: true, finishedMealPlans });
  }
  await Promise.allSettled([remindRiders(),remindMealParticipants()]).then(results=>{
    if (results.some(result=>result.status==="rejected")) console.error("Paustik delivery reminder check was incomplete.");
  });
  const [orders,school]=await Promise.all([expireOverdueOrders(),flagLateSchoolTiffins()]);
  const finishedMealPlans = await closeFinishedMealPlans(prisma);
  const receipts = await prisma.whatsappSupportReceipt.deleteMany({
    where: {createdAt:{lt:new Date(Date.now()-7*24*60*60*1000)}}
  });
  return NextResponse.json({...orders,...school,expiredWeeklyMeals,finishedMealPlans,whatsappReceiptsRemoved:receipts.count},{status:expiredWeeklyMeals===null?503:200});
}
