import { NextRequest, NextResponse } from "next/server";
import { kitchenId } from "@/lib/kitchen-handoff";

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  // Distribution marker only. It never grants access or changes user roles.
  if (path === "/app" && request.nextUrl.searchParams.get("store") === "phonepe") {
    const response = NextResponse.next();
    response.cookies.set("__Host-paustik-store", "phonepe", {
      path: "/", httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30,
    });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
  if (path.startsWith("/downloads/") && request.cookies.get("__Host-paustik-store")?.value === "phonepe") {
    return new NextResponse(null, {status:404, headers:{"Cache-Control":"private, no-store"}});
  }
  const headers = new Headers(request.headers);
  headers.set("x-paustik-page", path);
  const id = kitchenId(request.nextUrl.pathname.split("/")[3]);
  headers.set("x-pausstik-kitchen", id ?? "");
  headers.set("x-pausstik-admin", request.nextUrl.pathname.startsWith("/admin/") || request.nextUrl.pathname === "/admin" ? "true" : "false");
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/((?!api/|_next/|.*\\.[^/]+$).*)", "/downloads/:path*", "/customer/kitchens/:id", "/admin/:path*"] };
