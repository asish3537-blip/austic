import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { signInLink } from "@/lib/kitchen-handoff";
import { redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import {canUseBusinessSession} from "@/lib/admin-access";
import {availableWorkspace,canSwitchWorkspace,workspaceRootId} from "@/lib/role-workspace-policy";
import { isLocalAuthMode } from "@/lib/local-auth-mode";

const SESSION_COOKIE = "paustik_session";
const SESSION_DAYS = 30;

export type AppRole = "CUSTOMER" | "MOTHER" | "DELIVERY_AGENT" | "ADMIN";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: AppRole;
  status: "PENDING" | "ACTIVE" | "SUSPENDED" | "REJECTED";
  identityOwnerId?: string | null;
  emailVerifiedAt: Date | null;
  adminAuthVersion?: number;
  adminAuthenticatorEnabled?: boolean;
};

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export async function createSession(userId: string, adminAuthVersion?: number) {
  const rawToken = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  if (isLocalAuthMode()) {
    const local = await import("@/lib/local-auth-db");
    local.createLocalSession(userId, sha256(rawToken), expiresAt);
  } else {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      if (user.identityOwnerId || user.status === "SUSPENDED" || user.status === "REJECTED") throw new Error("ACCOUNT_UNAVAILABLE");
      // A concurrent enrollment/reset can only issue a stale, unusable session.
      if (user.role === "ADMIN" && (adminAuthVersion === undefined || user.adminAuthVersion !== adminAuthVersion)) throw new Error("ADMIN_AUTH_CHANGED");
      await tx.authSession.create({
        data: { userId, tokenHash: sha256(rawToken), expiresAt, adminAuthVersion: adminAuthVersion ?? 0 },
      });
    });
  }
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, rawToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

// Rotate the current session after a server-authorized role switch. Keep the
// previous expiration and lock the root identity against password resets.
export async function switchWorkspaceSession(currentId:string,targetId:string) {
  const cookieStore=await cookies(),previous=cookieStore.get(SESSION_COOKIE)?.value;
  if(!previous||isLocalAuthMode())throw new Error("WORKSPACE_UNAVAILABLE");
  const rawToken=randomBytes(32).toString("base64url");
  const expiresAt=await prisma.$transaction(async tx=>{
    const sourceBefore=await tx.user.findUnique({where:{id:currentId}});
    if(!sourceBefore)throw new Error("WORKSPACE_UNAVAILABLE");
    const rootId=workspaceRootId(sourceBefore);
    await tx.$queryRaw`SELECT id FROM paustik_marketplace.users WHERE id = ${rootId}::uuid FOR UPDATE`;
    const [source,target,owner,previousSession]=await Promise.all([
      tx.user.findUnique({where:{id:currentId}}),
      tx.user.findUnique({where:{id:targetId}}),
      tx.user.findUnique({where:{id:rootId}}),
      tx.authSession.findUnique({where:{tokenHash:sha256(previous)}}),
    ]);
    if(!source||!target||!owner||!canSwitchWorkspace(source,target,owner)||!previousSession||previousSession.userId!==currentId||previousSession.revokedAt||previousSession.expiresAt<=new Date())throw new Error("WORKSPACE_UNAVAILABLE");
    if(source.identityOwnerId&&previousSession.adminAuthVersion!==owner.adminAuthVersion)throw new Error("WORKSPACE_UNAVAILABLE");
    const revoked=await tx.authSession.updateMany({where:{id:previousSession.id,revokedAt:null},data:{revokedAt:new Date()}});
    if(revoked.count!==1)throw new Error("WORKSPACE_UNAVAILABLE");
    await tx.authSession.create({data:{userId:target.id,tokenHash:sha256(rawToken),expiresAt:previousSession.expiresAt,adminAuthVersion:owner.adminAuthVersion}});
    return previousSession.expiresAt;
  });
  cookieStore.set(SESSION_COOKIE,rawToken,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",expires:expiresAt});
}

export async function clearSession() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE)?.value;
  if (rawToken) {
    if (isLocalAuthMode()) {
      const local = await import("@/lib/local-auth-db");
      local.revokeLocalSession(sha256(rawToken));
    } else {
      await prisma.authSession.updateMany({
        where: { tokenHash: sha256(rawToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
  }
  cookieStore.delete(SESSION_COOKIE);
}

// Only setup pages and the authenticator endpoint may use this restricted session.
export const getSecuritySetupUser = cache(async (): Promise<SessionUser | null> => {
  const rawToken = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!rawToken) return null;
  if (isLocalAuthMode()) {
    const local = await import("@/lib/local-auth-db");
    const user = local.findLocalUserForSession(sha256(rawToken));
    if (!user || user.status === "SUSPENDED" || user.status === "REJECTED") return null;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      emailVerifiedAt: user.emailVerifiedAt,
    };
  }
  const readSession = () => prisma.authSession.findUnique({
    where: { tokenHash: sha256(rawToken) },
    select: { userId: true, revokedAt: true, expiresAt: true, adminAuthVersion: true,
      user: { select: { id: true, name: true, email: true, role: true, status: true, emailVerifiedAt: true, adminAuthVersion: true, adminAuthenticator: {select: {enabledAt:true}}, identityOwnerId: true, identityOwner: {select:{email:true,id:true,role:true,status:true,identityOwnerId:true,emailVerifiedAt:true,adminAuthVersion:true}} } },
    },
  });
  const session = await readSession().catch(async (error: unknown) => {
    // Retry only this read after a PostgreSQL connection shutdown.
    if (!(error instanceof Error) || !/57P01|terminating connection due to administrator command/i.test(error.message)) throw error;
    await new Promise(resolve => setTimeout(resolve, 200));
    return readSession();
  });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;
  if (session.user.role === "ADMIN" && session.adminAuthVersion !== session.user.adminAuthVersion) return null;
  // A linked workspace can only be entered by the authenticated identity owner.
  // Password resets and identity suspension invalidate all linked sessions.
  const owner=session.user.identityOwner;
  if(session.user.identityOwnerId&&(!owner||!availableWorkspace(owner)||owner.identityOwnerId||!owner.emailVerifiedAt||session.user.role==="ADMIN"||session.adminAuthVersion!==owner.adminAuthVersion))return null;

  if (session.user.status === "SUSPENDED" || session.user.status === "REJECTED") {
    await prisma.authSession.updateMany({
      where: { userId: session.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return null;
  }
  return {
    id: session.user.id,
    name: session.user.name,
    email: owner?.emailVerifiedAt ? owner.email : session.user.email,
    role: session.user.role as AppRole,
    status: session.user.status,
    emailVerifiedAt: session.user.emailVerifiedAt,
    identityOwnerId: session.user.identityOwnerId,
    adminAuthVersion: session.user.adminAuthVersion,
    adminAuthenticatorEnabled: Boolean(session.user.adminAuthenticator?.enabledAt),
  };
});

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
 const user = await getSecuritySetupUser();
 return user && canUseBusinessSession(user) ? user : null;
});

export function roleHome(user: Pick<SessionUser, "role" | "status">) {
  if (user.status !== "ACTIVE") return "/account/pending";
  switch (user.role) {
    case "CUSTOMER": return "/customer/dashboard";
    case "MOTHER": return "/mother/dashboard";
    case "DELIVERY_AGENT": return "/delivery/dashboard";
    case "ADMIN": return "/admin/paustik-admin";
  }
}

export async function requireAuthenticatedUser() {
  const user = await getSecuritySetupUser();
  if (!user) {
    const requestHeaders = await headers();
    if (requestHeaders.get("x-pausstik-admin") === "true") redirect("/admin-sign-in");
    redirect(signInLink("/sign-in", requestHeaders.get("x-pausstik-kitchen") ?? undefined));
  }
  return user;
}

export async function requireRole(role: AppRole, allowSecuritySetup = false) {
  const user = await requireAuthenticatedUser();
  if (user.status !== "ACTIVE") redirect("/account/pending");
  if (user.role !== role) redirect(roleHome(user));
  if (!allowSecuritySetup && !canUseBusinessSession(user)) redirect("/admin/security?setup=1");
  return user;
}

export async function sessionUserFromRequest() {
  return getCurrentUser();
}
