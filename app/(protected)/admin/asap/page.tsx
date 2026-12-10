import { AsapWorkspace } from "@/components/asap-workspace";
import { requireRole } from "@/lib/auth";

export default async function AsapOperationsPage() {
  await requireRole("ADMIN");
  return <main className="dashboard-shell"><h1>ASAP deliveries</h1><AsapWorkspace mode="admin"/></main>;
}
