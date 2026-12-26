import { AdminAuthError, reserveAdminAttempt } from "@/lib/admin-authenticator";
import { readBoundedBody, RequestTooLarge } from "@/lib/request-body";
import bcrypt from "bcryptjs";
import {sendPendingOrderEmails} from "@/lib/order-email";
import { after, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createSession, roleHome } from "@/lib/auth";
import { accountPasswordLoginSchema } from "@/lib/auth-validation";
import { rejectCrossOrigin, serviceUnavailable } from "@/lib/http";

export const runtime = "nodejs";
const DUMMY_PASSWORD_HASH = bcrypt.hashSync("Pausstik-unknown-account-only", 12);


export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  if (!process.env.DATABASE_URL || !process.env.AUTH_SECRET) return serviceUnavailable();

  let body: unknown;
  try { body = JSON.parse(await readBoundedBody(request, 4096)); }
  catch (error) { return NextResponse.json({ error: "Enter your username or email and password." }, { status: error instanceof RequestTooLarge ? 413 : 400 }); }
  const parsed = accountPasswordLoginSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid username or email and password." }, { status: 400 });

  const identifier = parsed.data.identifier;
  try {
    const user = await prisma.user.findFirst({ where: {
      identityOwnerId: null,
      ...(identifier.includes("@") ? { email: identifier } : { username: identifier }),
    } });
    // Both aliases share the existing account's failure budget.
    const hash = await reserveAdminAttempt(`email-password-login:${user?.email.toLowerCase() ?? identifier}`, 8);
    const passwordMatches = user?.passwordHash
      ? await bcrypt.compare(parsed.data.password, user.passwordHash)
      : await bcrypt.compare(parsed.data.password, DUMMY_PASSWORD_HASH);
    if (!user || user.role === "ADMIN" || user.status === "SUSPENDED" || user.status === "REJECTED" || !passwordMatches) {
      return NextResponse.json({ error: "The username, email or password is incorrect, or this account is unavailable." }, { status: 401 });
    }
    if (!user.emailVerifiedAt) {
      return NextResponse.json({ error: "Verify your email first. Use “Email me a code” on the sign-in screen to verify and sign in." }, { status: 403 });
    }

    await prisma.$transaction([
      prisma.failedLoginAttempt.deleteMany({ where: { identifierHash: hash } }),
      prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }),
    ]);
    await createSession(user.id);
    after(()=>sendPendingOrderEmails([user.id],fetch,true));
    return NextResponse.json({ destination: roleHome({ role: user.role, status: user.status }) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AdminAuthError) return NextResponse.json({ error: "Too many sign-in attempts. Wait 15 minutes and try again." }, { status: error.status });
    console.error("Paustik email and password sign-in failed.", error instanceof Error ? error.name : "unknown error");
    return serviceUnavailable();
  }
}
