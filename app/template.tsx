import {headers} from "next/headers";
import {redirect} from "next/navigation";
import {getCurrentUser} from "@/lib/auth";
import {needsWebsiteLogin} from "@/lib/account-entry";

export default async function WebsiteGate({children}:{children:React.ReactNode}) {
  const path = (await headers()).get("x-paustik-page") ?? "/";
  const syntheticMapsPreview = path === "/maps-preview" && process.env.VERCEL_ENV === "preview";
  if (!syntheticMapsPreview && needsWebsiteLogin(path) && !await getCurrentUser()) redirect("/sign-in");
  return children;
}
