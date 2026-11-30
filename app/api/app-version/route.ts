import { appBuild } from "@/lib/app-release";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ build: appBuild }, { headers: { "Cache-Control": "no-store" } });
}
