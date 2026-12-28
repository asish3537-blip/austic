"use client";
import { useState } from "react";
import Link from "next/link";
import { UiText } from "@/components/ui-language";

type Result = { postcode: string; pointKey?:string; operational: boolean; known?: boolean; basis?: string; watching: boolean; canRequest: boolean };

export function PostcodeCheck({ postcode, initialPostcode="", settingsHref, point }: { postcode?: string; initialPostcode?:string; settingsHref?: string; point?:{latitude:number;longitude:number} }) {
  const [input, setInput] = useState(/^[1-9][0-9]{5}$/.test(initialPostcode)?initialPostcode:"");
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const value = postcode ?? input;
  const pointKey = point ? point.latitude + "," + point.longitude : undefined;
  const current = result?.postcode === value && result.pointKey === pointKey ? result : null;
  const valid = /^[1-9][0-9]{5}$/.test(value);

  async function check() {
    if (!valid || busy) return;
    setBusy(true);
    setResult(null);
    setMessage("");
    try {
      const response = point
        ? await fetch("/api/marketplace/postcode", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"check",postcode:value,...point}),cache:"no-store"})
        : await fetch("/api/marketplace/postcode?postcode=" + encodeURIComponent(value), { cache: "no-store" });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setResult({ postcode: value, pointKey, ...data });
    } catch { setMessage("Could not check postcode availability"); }
    finally { setBusy(false); }
  }

  async function updateWatch() {
    if (!current?.canRequest || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/marketplace/postcode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postcode: value, enabled: !current.watching }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save your alert.");
      setResult({ ...current, watching: data.watching, operational: current.operational || data.operational, known: data.operational ? true : current.known });
    } catch (error) {
      setMessage(error instanceof Error && !(error instanceof SyntaxError) ? error.message : "Could not save your alert.");
    } finally { setBusy(false); }
  }

  return <div className="postcode-check">
    <div className="postcode-controls">
      {postcode === undefined && <label><UiText text="Postal PIN code"/><input
        value={input} disabled={busy} onChange={event => { setInput(event.target.value.replace(/\D/g, "").slice(0, 6)); setMessage(""); }}
        inputMode="numeric" autoComplete="postal-code" maxLength={6} placeholder="751024"/></label>}
      <button type="button" className="button button-small button-quiet" disabled={busy || !valid} onClick={() => void check()}>
        <UiText text={busy && !current ? "Checking…" : "Check postcode availability"}/>
      </button>
    </div>
    {current && <div className="postcode-result" data-status={current.operational ? "operational" : current.known === false ? "unknown" : "unserved"}>
      <strong role="status"><UiText text={current.operational ? "Paustik operates in this postcode" : current.known === false ? "Set your map pin to confirm delivery to your address." : "No active kitchen within 25 km of this location"}/></strong>
      {current.known !== false && current.basis !== "saved_pin" && current.basis !== "selected_pin" && <p><UiText text="Postcode coverage is approximate. Set your map pin to confirm delivery."/></p>}
      {current.watching && <p><UiText text="Alert on. We’ll notify you here when a kitchen starts accepting orders."/></p>}
      {(!current.operational || current.watching) && (current.canRequest
        ? <button type="button" className="button button-small button-quiet" disabled={busy} onClick={() => void updateWatch()}>
            <UiText text={current.watching ? "Remove alert" : "Notify me"}/>
          </button>
        : <Link className="text-link" href="/sign-in"><UiText text="Sign in to set an alert"/> →</Link>)}
      {settingsHref && <Link className="text-link postcode-location-link" href={settingsHref}><UiText text="Set delivery location"/> →</Link>}
    </div>}
    {message && <p role="alert"><UiText text={message}/></p>}
  </div>;
}
