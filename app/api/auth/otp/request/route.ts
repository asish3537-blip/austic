import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isPhoneOtpConfigured, normalizePhoneNumber, sendPhoneOtp } from "@/lib/phone-otp";
import { phoneLookupCandidates } from "@/lib/phone-number";
import { otpRequestSchema } from "@/lib/auth-validation";
import { rejectCrossOrigin } from "@/lib/http";
import { isLocalAuthMode } from "@/lib/local-auth-mode";
import { isEmailConfigured } from "@/lib/email";
import { attachDemoOtpCookie, createDemoOtp, isDemoAuthEnabled } from "@/lib/demo-auth";
import { AdminAuthError, reserveAdminAttempt } from "@/lib/admin-authenticator";
import { canUseMetaWhatsappPhone } from "@/lib/meta-whatsapp-otp";

export const runtime = "nodejs";

function phoneOtpUnavailable() {
  return NextResponse.json({ error: "This sign-in code option is not connected yet. Please choose another method or contact Paustik support." }, { status: 503 });
}

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const localAuth = isLocalAuthMode();
  const demoAuth = !localAuth && isDemoAuthEnabled();
  if (!localAuth && (!process.env.DATABASE_URL || !process.env.AUTH_SECRET)) return NextResponse.json({ error: "Account sign-in is not configured yet. Please contact Paustik support." }, { status: 503 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Enter your phone number." }, { status: 400 }); }
  const parsed = otpRequestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid phone number." }, { status: 400 });
  if (!localAuth && !demoAuth && !isPhoneOtpConfigured(parsed.data.channel)) return phoneOtpUnavailable();
  if (!localAuth && !demoAuth && parsed.data.purpose === "signup" && parsed.data.role !== "CUSTOMER" && !isEmailConfigured()) {
    return NextResponse.json({ error: "New account registration will open when Paustik email confirmation is connected. Please try again later; no phone code was sent." }, { status: 503 });
  }
  const phone = normalizePhoneNumber(parsed.data.phone);
  if (!phone) return NextResponse.json({ error: "Enter a valid phone number with your country code. Indian numbers can use 10 digits or +91." }, { status: 400 });
  if (!localAuth && !demoAuth && parsed.data.channel === "whatsapp" && !canUseMetaWhatsappPhone(phone)) {
    return NextResponse.json({ error: "This WhatsApp trial is available only to the approved test number." }, { status: 403 });
  }

  if (localAuth) {
    try {
      const local = await import("@/lib/local-auth-db");
      const result = local.issueLocalPhoneCode(phone);
      if (!result.code) {
        return NextResponse.json({ error: `Please wait ${result.retryAfterSeconds} seconds before requesting another local code.` }, { status: 429 });
      }
      return NextResponse.json({
        sent: true,
        developmentCode: result.code,
        message: `Local sign-in is enabled because no hosted database is configured. No ${parsed.data.channel === "whatsapp" ? "WhatsApp" : "SMS"} was sent; use the one-time code shown below.`,
      });
    } catch (error) {
      console.error("Paustik local phone code could not be created.", error instanceof Error ? error.name : "unknown error");
      return phoneOtpUnavailable();
    }
  }

  const candidates = phoneLookupCandidates(parsed.data.phone, phone);
  const ip = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();

  try {
    const user = await prisma.user.findFirst({ where: { phone: { in: candidates } }, select: { id: true, status: true, role: true } });
    if (parsed.data.purpose === "signup" && user) {
      return NextResponse.json({ error: "This phone number already has a Paustik account. Sign in with a phone code instead." }, { status: 409 });
    }

    // Keep sign-in responses the same for known and unknown numbers.
    if (parsed.data.purpose === "login" && (!user || user.role === "ADMIN" || user.status === "SUSPENDED" || user.status === "REJECTED")) {
      return NextResponse.json({ sent: true, message: "If a Paustik account uses this number, a sign-in code has been sent." });
    }

    if (ip) await reserveAdminAttempt(`phone-otp-request:ip:${ip}`, 5);
    await reserveAdminAttempt(`phone-otp-request:phone:${phone}`, 2);
    if (demoAuth) {
      if (parsed.data.purpose === "login" && (!user || user.role === "ADMIN")) {
        return NextResponse.json({ sent: true, message: "If a Paustik account uses this number, an in-app demo code is ready." }, { headers: { "Cache-Control": "no-store" } });
      }
      const challenge = createDemoOtp(phone, parsed.data.purpose);
      const response = NextResponse.json({
        sent: true,
        developmentCode: challenge.code,
        message: `Temporary demo sign-in: no ${parsed.data.channel === "whatsapp" ? "WhatsApp" : "SMS"} was sent. Use the code shown here; phone ownership is not verified in demo mode.`,
      }, { headers: { "Cache-Control": "no-store" } });
      attachDemoOtpCookie(response, challenge.token);
      return response;
    }
    await sendPhoneOtp(phone, parsed.data.channel, parsed.data.purpose);
    return NextResponse.json({
      sent: true,
      message: parsed.data.purpose === "signup"
        ? `We sent a 6-digit code by ${parsed.data.channel === "whatsapp" ? "WhatsApp" : "SMS"}. It expires shortly.`
        : `If a Paustik account uses this number, a sign-in code has been sent by ${parsed.data.channel === "whatsapp" ? "WhatsApp" : "SMS"}.`,
    });
  } catch (error) {
    if (error instanceof AdminAuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Paustik phone verification request failed.", error instanceof Error ? error.name : "unknown error");
    if (parsed.data.channel === "whatsapp" && error && typeof error === "object" && "twilioCode" in error && error.twilioCode === 68008) {
      return NextResponse.json({ error: "WhatsApp verification is not enabled in the Twilio Verify service yet. Configure a WhatsApp sender in Twilio, or choose SMS." }, { status: 503 });
    }
    return NextResponse.json({ error: "Paustik could not send a code right now. Check the number and try again shortly." }, { status: 503 });
  }
}
