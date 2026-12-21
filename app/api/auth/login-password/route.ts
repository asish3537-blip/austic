import { AdminAuthError, reserveAdminAttempt } from "@/lib/admin-authenticator";
import { readBoundedBody, RequestTooLarge } from "@/lib/request-body";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createSession, roleHome } from "@/lib/auth";
import { emailPasswordLoginSchema } from "@/lib/auth-validation";
import { rejectCrossOrigin, serviceUnavailable } from "@/lib/http";

export const runtime = "nodejs";
const DUMMY_PASSWORD_HASH = bcrypt.hashSync("Pausstik-unknown-account-only", 12);


export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  if (!process.env.DATABASE_URL || !process.env.AUTH_SECRET) return serviceUnavailable();

  let body: unknown;
  try { body = JSON.parse(await readBoundedBody(request, 4096)); }
  catch (error) { return NextResponse.json({ error: "Enter your email and password." }, { status: error instanceof RequestTooLarge ? 413 : 400 }); }
  const parsed = emailPasswordLoginSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });

  const email = parsed.data.email.toLowerCase();
  try {
    const hash = await reserveAdminAttempt(`email-password-login:${email}`, 8);

    const user = await prisma.user.findFirst({ where: { email, identityOwnerId: null } });
    const passwordMatches = user?.passwordHash
      ? await bcrypt.compare(parsed.data.password, user.passwordHash)
      : await bcrypt.compare(parsed.data.password, DUMMY_PASSWORD_HASH);
    if (!user || user.role === "ADMIN" || user.status === "SUSPENDED" || user.status === "REJECTED" || !passwordMatches) {
      return NextResponse.json({ error: "The email or password is incorrect, or this account is unavailable." }, { status: 401 });
    }
    if (!user.emailVerifiedAt) {
      return NextResponse.json({ error: "Verify your email first. Use “Email me a code” on the sign-in screen to verify and sign in." }, { status: 403 });
    }

    await prisma.$transaction([
      prisma.failedLoginAttempt.deleteMany({ where: { identifierHash: hash } }),
      prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }),
    ]);
    await createSession(user.id);
    return NextResponse.json({ destination: roleHome({ role: user.role, status: user.status }) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AdminAuthError) return NextResponse.json({ error: "Too many sign-in attempts. Wait 15 minutes and try again." }, { status: error.status });
    console.error("Paustik email and password sign-in failed.", error instanceof Error ? error.name : "unknown error");
    return serviceUnavailable();
  }
}
