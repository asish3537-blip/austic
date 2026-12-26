import {recordDispute} from "@/lib/dispute-review";
import {recordAsapFeeReceipt} from "@/lib/asap-service-payment";
import {confirmDeposit} from "@/lib/test-deposit";
import { readBoundedBody, RequestTooLarge } from "@/lib/request-body";
import { NextResponse } from "next/server";
import { validRazorpaySignature, recordRazorpayReceipt } from "@/lib/razorpay";
import { recordWeeklyReceipt } from "@/lib/weekly-payment";

export async function POST(request: Request) {
  const weeklyOnly = new URL(request.url).searchParams.get("flow") === "weekly";
  const secret = weeklyOnly ? process.env.RAZORPAY_WEEKLY_WEBHOOK_SECRET : process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook setup pending." }, { status: 503 });
  let raw: string;
  try { raw = await readBoundedBody(request, 100_000); }
  catch (error) { return NextResponse.json({ error: "Invalid webhook body." }, { status: error instanceof RequestTooLarge ? 413 : 400 }); }
  if (!validRazorpaySignature(raw, request.headers.get("x-razorpay-signature") || "", secret)) return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  try {
    const event = JSON.parse(raw);
    if(typeof event.event==="string"&&event.event.startsWith("payment.dispute.")){
      await recordDispute(event.payload?.dispute?.entity);
      return NextResponse.json({received:true});
    }
    if (!["payment.captured","payment.authorized"].includes(event.event)) return NextResponse.json({ received: true });
    const payment = event.payload?.payment?.entity;
    if (!/^order_[A-Za-z0-9]+$/.test(payment?.order_id) || !/^pay_[A-Za-z0-9]+$/.test(payment?.id)) return NextResponse.json({ error: "Invalid payment event." }, { status: 400 });
    if (weeklyOnly) {
      const result = await recordWeeklyReceipt(payment.order_id,payment.id);
      if (event.event==="payment.captured" && result && !result.paid) return NextResponse.json({ error: "Capture not confirmed yet." }, { status: 503 });
      return NextResponse.json({ received: true });
    }
    if (event.event === "payment.authorized") {
      await recordWeeklyReceipt(payment.order_id,payment.id);
      return NextResponse.json({ received: true });
    }
    const result = await confirmDeposit(payment.order_id,payment.id) ?? await recordAsapFeeReceipt(payment.order_id,payment.id) ?? await recordWeeklyReceipt(payment.order_id,payment.id) ?? await recordRazorpayReceipt(payment.order_id, payment.id);
    if (!result.paid) return NextResponse.json({ error: "Capture not confirmed yet." }, { status: 503 });
    return NextResponse.json({ received: true });
  } catch { return NextResponse.json({ error: "Could not reconcile payment. Retry required." }, { status: 503 }); }
}

