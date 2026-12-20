import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";

export default async function ExplorePaustikPage() {
  await requireRole("CUSTOMER");
  redirect("/customer/dashboard");
}
