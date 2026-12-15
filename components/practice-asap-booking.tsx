"use client";

import { useRef, useState, type FormEvent } from "react";

type Receipt = { reference: string; route: { pickupCity: string; dropoffCity: string; meters: number } };

export function PracticeAsapBooking() {
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [busy, setBusy] = useState(false);
  const attempt = useRef<{ route: string; key: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const point = (prefix: "pickup" | "dropoff") => ({
      city: String(fields.get(prefix + "City")),
      latitude: Number(fields.get(prefix + "Latitude")),
      longitude: Number(fields.get(prefix + "Longitude")),
    });
    const route = { pickup: point("pickup"), dropoff: point("dropoff") };
    const serialized = JSON.stringify(route);
    if (attempt.current?.route !== serialized) attempt.current = { route: serialized, key: crypto.randomUUID() };
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/pilot/asap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...route, requestKey: attempt.current.key }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setReceipt(data);
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : "Could not save the practice parcel.");
    } finally {
      setBusy(false);
    }
  }

  if (receipt) return <div role="status">
    <h2>Practice parcel booked</h2>
    <p>{receipt.route.pickupCity} to {receipt.route.dropoffCity} · {(receipt.route.meters / 1000).toFixed(1)} km straight line</p>
    <p>Reference {receipt.reference}</p>
    <p>Simulated · ₹0 charged · No rider dispatched</p>
  </div>;

  return <form className="workspace-form" onSubmit={submit}>
    <p>Use the sample route below or enter coordinates for other practice locations.</p>
    <fieldset disabled={busy}>
      <legend>Practice pickup</legend>
      <label>Pickup city<input name="pickupCity" defaultValue="Bhubaneswar" required minLength={2} maxLength={80} /></label>
      <label>Pickup latitude<input type="number" name="pickupLatitude" defaultValue="20.2961" min={-90} max={90} step="any" required /></label>
      <label>Pickup longitude<input type="number" name="pickupLongitude" defaultValue="85.8245" min={-180} max={180} step="any" required /></label>
    </fieldset>
    <fieldset disabled={busy}>
      <legend>Practice drop-off</legend>
      <label>Drop-off city<input name="dropoffCity" defaultValue="Cuttack" required minLength={2} maxLength={80} /></label>
      <label>Drop-off latitude<input type="number" name="dropoffLatitude" defaultValue="20.4625" min={-90} max={90} step="any" required /></label>
      <label>Drop-off longitude<input type="number" name="dropoffLongitude" defaultValue="85.8828" min={-180} max={180} step="any" required /></label>
    </fieldset>
    <button type="submit" className="button" disabled={busy}>{busy ? "Saving practice parcel…" : "Book practice parcel"}</button>
    {error && <p role="alert">{error}</p>}
  </form>;
}
