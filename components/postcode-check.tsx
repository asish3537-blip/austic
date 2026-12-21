"use client";
import { useState } from "react";
import Link from "next/link";
import { UiText } from "@/components/ui-language";

export function PostcodeCheck({ postcode, settingsHref }: { postcode?: string; settingsHref?: string }) {
  const [input,setInput] = useState("");
  const [result,setResult] = useState<{postcode:string;status:"operational"|"unserved"|"error"}|null>(null);
  const [busy,setBusy] = useState(false);
  const value = postcode ?? input;
  async function check() {
    if (busy || !/^[1-9][0-9]{5}$/.test(value)) return;
    setBusy(true);setResult(null);
    try {
      const r = await fetch("/api/marketplace/postcode?postcode="+encodeURIComponent(value), {cache:"no-store"});
      if (!r.ok) throw Error();
      const data = await r.json();
      setResult({postcode:value,status:data.operational?"operational":"unserved"});
    } catch { setResult({postcode:value,status:"error"}); }
    finally {setBusy(false);}
  }
  const status = result?.postcode === value ? result.status : null;
  return <div className="postcode-check">
    {postcode === undefined && <label><UiText text="Postal PIN code"/><input value={input} onChange={e=>setInput(e.target.value.replace(/\D/g,"").slice(0,6))} inputMode="numeric" autoComplete="postal-code" maxLength={6} placeholder="751024"/></label>}
    <button type="button" className="button button-small button-quiet" disabled={busy||!/^[1-9][0-9]{5}$/.test(value)} onClick={()=>void check()}><UiText text={busy?"Checking…":"Check postcode availability"}/></button>
    {status && <div className="postcode-result" data-status={status} role="status">
      <strong><UiText text={status==="operational"?"Paustik operates in this postcode":status==="unserved"?"No active kitchen is registered in this postcode":"Could not check postcode availability"}/></strong>
      <p><UiText text={status==="operational"?"Set your map pin to confirm delivery to your address.":status==="unserved"?"Paustik may not be operational here yet. Try another postcode or choose a map location to check nearby kitchens.":"Please try again in a moment."}/></p>
      {settingsHref && status!=="error" && <Link className="text-link" href={settingsHref}><UiText text="Set delivery location"/> →</Link>}
    </div>}
  </div>;
}
