import Link from "next/link";
import { publicPilotEnabled } from "@/lib/pilot-catalog";
import { tastingOpen } from "@/lib/tasting-week";
import { TastingApp } from "./tasting-app";
import "./tasting.css";

export const dynamic = "force-dynamic";
export const metadata = {title:"Tasting week · Paustik",robots:{index:false}};

export default function TastingWeek() {
  if (!publicPilotEnabled() || !tastingOpen()) {
    return <main className="dashboard-shell"><h1>Tasting week is closed</h1><Link href="/browse">Browse kitchens →</Link></main>;
  }
  return <TastingApp/>;
}
