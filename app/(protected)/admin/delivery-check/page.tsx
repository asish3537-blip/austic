import { requireRole } from "@/lib/auth";
import DeliveryCheck from "./check";

export default async function Page() {
  await requireRole("ADMIN");
  return <DeliveryCheck/>;
}
