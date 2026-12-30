import {isVerifiedQaCapture} from "@/lib/qa-capture";
import {checkRefundEvent} from "@/lib/order-source-refund";
import {recordDispute} from "@/lib/dispute-review";
import {recordAsapFeeReceipt} from "@/lib/asap-service-payment";
import {confirmDeposit} from "@/lib/test-deposit";
import { readBoundedBody, RequestTooLarge } from "@/lib/request-body";
import { NextResponse } from "next/server";
import { validRazorpaySignature, recordKnownReceipt } from "@/lib/razorpay";
import { recordWeeklyReceipt } from "@/lib/weekly-payment";

export async function POST(request: Request) {
  const weeklyEndpoint = new URL(request.url).searchParams.get("flow") === "weekly";
  const secret = weeklyEndpoint ? process.env.RAZORPAY_WEEKLY_WEBHOOK_SECRET : process.env.RAZORPAY_WEBHOOK_SECRET;
  const report = (reason:string) => console.error("Razorpay webhook retry", {flow:weeklyEndpoint?"weekly":"standard",reason});
  if (!secret) report("configuration");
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
    if(["refund.processed","refund.failed"].includes(event.event)){
      const refund=event.payload?.refund?.entity;
      await checkRefundEvent(refund?.id,refund?.payment_id);
      return NextResponse.json({received:true});
    }
    if (!["payment.captured","payment.authorized"].includes(event.event)) return NextResponse.json({ received: true });
    const payment = event.payload?.payment?.entity;
    if (!/^order_[A-Za-z0-9]+$/.test(payment?.order_id) || !/^pay_[A-Za-z0-9]+$/.test(payment?.id)) return NextResponse.json({ error: "Invalid payment event." }, { status: 400 });
    if (weeklyEndpoint) {
      // The existing merchant endpoint receives all captures. Preserve its
      // dedicated secret and never route these events into pilot deposits.
      const weekly = await recordWeeklyReceipt(payment.order_id,payment.id);
      const result = weekly ?? (event.event==="payment.captured"
        ? await recordKnownReceipt(payment.order_id,payment.id) ?? await recordAsapFeeReceipt(payment.order_id,payment.id)
        : null);
      if (event.event==="payment.captured" && result && !result.paid) { report("capture_pending"); return NextResponse.json({ error: "Capture not confirmed yet." }, { status: 503 }); }
      return NextResponse.json({ received: true });
    }
    if (event.event === "payment.authorized") {
      await recordWeeklyReceipt(payment.order_id,payment.id);
      return NextResponse.json({ received: true });
    }
    const result = await confirmDeposit(payment.order_id,payment.id) ?? await recordAsapFeeReceipt(payment.order_id,payment.id) ?? await recordWeeklyReceipt(payment.order_id,payment.id) ?? await recordKnownReceipt(payment.order_id, payment.id);
    if (!result) {
      // Only after signature verification and all normal account lookups.
      if (isVerifiedQaCapture(payment)) return NextResponse.json({received:true});
      throw new Error("Unknown payment order.");
    }
    if (!result.paid) { report("capture_pending"); return NextResponse.json({ error: "Capture not confirmed yet." }, { status: 503 }); }
    return NextResponse.json({ received: true });
  } catch (error) {
    const message=error instanceof Error ? error.message : "";
    report(message==="Unknown payment order."?"unknown_order":
      message==="Payment details do not match this order."?"details_mismatch":
      message==="Razorpay could not complete the request."?"provider_request":
      message==="Payment already changed. Contact support."?"state_changed":"reconciliation");
    return NextResponse.json({ error: "Could not reconcile payment. Retry required." }, { status: 503 }); }
}

