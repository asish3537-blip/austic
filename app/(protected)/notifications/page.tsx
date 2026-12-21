import {UiText} from "@/components/ui-language";
import Link from "next/link";
import { requireAuthenticatedUser, roleHome } from "@/lib/auth";
import { NotificationCenter } from "@/components/notification-center";
export default async function NotificationsPage({searchParams}:{searchParams:Promise<{view?:string}>}) {
  const user = await requireAuthenticatedUser();
  const params=await searchParams;
  return <main className="dashboard-shell notifications-page"><Link href={roleHome(user)}><UiText text={"← Back to workspace"}/></Link><h1><UiText text={"Notifications"}/></h1><NotificationCenter full initialView={params.view==="new"||params.view==="active"?params.view:"latest"}/></main>;
}
