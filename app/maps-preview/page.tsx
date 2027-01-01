import { notFound } from "next/navigation";
import { LiveDeliveryMap } from "@/components/live-delivery-map";

export const dynamic = "force-dynamic";
export const metadata = { title: "Paustik · Maps QA", robots: { index: false, follow: false } };

export default function MapsPreview() {
  if (process.env.VERCEL_ENV !== "preview") notFound();
  return (
    <main style={{ maxWidth: 680, margin: "auto", padding: 20 }}>
      <section className="dashboard-card">
        <small>PAUSTIK · STAGING ONLY</small>
        <h1>Delivery route test</h1>
        <p>Fixed synthetic test coordinates in Bhubaneswar. This is not an active delivery and does not use customer or rider records.</p>
        <LiveDeliveryMap
          rider={{ latitude: 20.291, longitude: 85.824 }}
          dropoff={{ latitude: 20.302, longitude: 85.837 }}
          destinationLabel="Test destination"
        />
        <p>Travel times are estimates. Select Show live pins to stop refreshing the test route.</p>
      </section>
    </main>
  );
}
