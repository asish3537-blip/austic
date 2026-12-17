import {cookies} from "next/headers";
import { AppDownloadSection } from "@/components/app-download-section";

export const metadata = { title: "Download the Paustik app" };

import {redirect} from "next/navigation";

export default async function InstallPage() {
  if ((await cookies()).get("__Host-paustik-store")?.value==="phonepe") redirect("/app");
  return <main><AppDownloadSection standalone/></main>;
}
