import {redirect} from "next/navigation";
import {getCurrentUser,roleHome} from "@/lib/auth";

export default async function JoinPage(){
  const user=await getCurrentUser();
  if (!user) redirect("/sign-in");
  const role="DELIVERY_AGENT";
  redirect(user.role===role?roleHome(user):"/account/workspaces?apply="+role);
}
