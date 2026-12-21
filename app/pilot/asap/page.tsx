import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { publicPilotEnabled } from "@/lib/pilot-catalog";
import { PracticeAsapBooking } from "@/components/practice-asap-booking";

export const metadata = { title: "Practice ASAP parcel", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function PracticeAsapPage() {
  if (!publicPilotEnabled()) notFound();
  const user = await getCurrentUser();
  return <main className="dashboard-shell">
    <section className="dashboard-card">
      <h1>Practice ASAP parcel</h1>
      <p>This booking is a simulation. Practice distances can exceed the live booking limit. No rider is notified and no payment is taken.</p>
      {user?.status === "ACTIVE" ? <PracticeAsapBooking /> :
        <Link className="button" href="/sign-in?asap=1">Sign in to try a practice parcel</Link>}
    </section>
  </main>;
}
