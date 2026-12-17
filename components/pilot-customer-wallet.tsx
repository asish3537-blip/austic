"use client";
import {useOfferWords} from "./coupon-shelf";
import { UiText } from "@/components/ui-language";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
type Wallet = { coins?:{welcome:number;total:number;awards:{orderNumber:string;coins:number}[]};testHistory?:boolean;next?:string|null;balance: number; pilot: { enabled: boolean; starterGranted: boolean; starterAmount: number; topUpRemaining: number }; entries: { id: string; direction: string; amount: number; createdAt:string;description: string }[] };
export function PilotCustomerWallet() {
  const w=useOfferWords();
  const [expanded,expand]=useState(false);
  const [wallet, setWallet] = useState<Wallet | null>(null); const [amount, setAmount] = useState(100); const [busy, setBusy] = useState(false); const [message, setMessage] = useState(""); const [error, setError] = useState(""); const requestId = useRef<string | null>(null); const router = useRouter();
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        let r = await fetch("/api/customer/wallet", { cache: "no-store" }); let data = await r.json();
        if (!r.ok) throw new Error(data.error || "Wallet could not load.");
        if (data.pilot?.enabled && !data.pilot.starterGranted) {
          const credit = await fetch("/api/customer/wallet", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "starter" }) });
          if (!credit.ok) throw new Error("Test credit could not load. Refresh to try again.");
          r = await fetch("/api/customer/wallet", { cache: "no-store" }); data = await r.json(); if (!r.ok) throw new Error(data.error || "Wallet could not load.");
        }
        if (active) setWallet(data);
      } catch (e) { if (active) setError(e instanceof Error ? e.message : "Wallet could not load."); }
    }
    void load(); const refresh = () => { void load(); }; window.addEventListener("paustik-wallet-updated", refresh); return () => { active = false; window.removeEventListener("paustik-wallet-updated", refresh); };
  }, []);
  async function addCredit() {
    setBusy(true); setMessage(""); setError(""); requestId.current ??= crypto.randomUUID();
    try {
      const r = await fetch("/api/customer/wallet", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "topup", amount, requestId: requestId.current }) }); const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Could not add test credit.");
      requestId.current = null; const fresh = await fetch("/api/customer/wallet", { cache: "no-store" }); if (!fresh.ok) throw new Error("Credit saved. Refresh to load your balance."); setWallet(await fresh.json()); setMessage(d.message); router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not add credit."); } finally { setBusy(false); }
  }
  async function older(){
    if(!wallet?.next||busy)return;
    setBusy(true);setError("");
    try{
      const r=await fetch("/api/customer/wallet?before="+encodeURIComponent(wallet.next),{cache:"no-store"});
      if(!r.ok)throw Error();
      const data:Wallet=await r.json();
      setWallet(prev=>prev&&prev.next===wallet.next?{...prev,entries:[...prev.entries,...data.entries],next:data.next}:prev);
    }catch{setError(w("Couldn’t load earlier entries.","पुरानी जानकारी नहीं मिली।","ପୁରୁଣା ବିବରଣୀ ମିଳିଲା ନାହିଁ।"))}finally{setBusy(false)}
  }
  return <section className="customer-wallet" id="wallet-section" aria-label="Paustik wallet"><div className="customer-wallet-heading"><div><span className="eyebrow">{wallet?.pilot.enabled ? <UiText text="Pilot test wallet"/> : w("INR · Wallet history","INR · वॉलेट विवरण","INR · ୱାଲେଟ୍ ବିବରଣୀ")}</span><h2><UiText text="Your Paustik wallet"/></h2><details><summary>{w("Credit & refund rules","क्रेडिट और रिफ़ंड","କ୍ରେଡିଟ୍ ଓ ଫେରସ୍ତ")}</summary><p>{wallet?.pilot.enabled ? <UiText text="₹555 starter test credit, plus up to ₹500 extra per account. Test credit is not a cash deposit and cannot be withdrawn. It can be used for pilot meal reservations."/> : "Voluntary cancellations deduct a ₹5 processing fee. Automatic cancellation after a one-hour delivery delay returns the full paid value to your wallet with no cancellation fee."}</p></details></div><strong aria-label="Wallet balance">{wallet ? `₹${wallet.balance.toFixed(2)}` : <UiText text="Loading…"/>}</strong></div>
  {wallet?.testHistory&&!wallet.pilot.enabled&&<p className="pk-review">{w("Wallet on hold for review. Pay separately via Razorpay.","वॉलेट की समीक्षा जारी है। Razorpay से अलग भुगतान करें।","ୱାଲେଟ୍ ଯାଞ୍ଚ ଚାଲିଛି। ରେଜରପେ ଦ୍ୱାରା ଅଲଗା ଦେୟ ଦିଅନ୍ତୁ।")}</p>}
  {wallet&&!wallet.pilot.enabled&&<div className="pk-money"><strong>{w("Add money","पैसे जोड़ें","ଟଙ୍କା ଯୋଡ଼ନ୍ତୁ")}</strong>
  <div>{[1,100,200,500].map(n=><button disabled key={n} type="button">₹{n}</button>)}</div>
  <small>{w("Wallet top-ups are unavailable. No money will be charged.","अभी पैसे नहीं जोड़ सकते। कोई शुल्क नहीं लगेगा।","ଟପ୍ ଅପ୍ ଉପଲବ୍ଧ ନାହିଁ। ଟଙ୍କା କଟିବ ନାହିଁ।")}</small></div>}
  {wallet?.coins&&<details className="pk-coins"><summary><UiText text="Paustik Coins"/> · {wallet.coins.total} <small>100 {w("coins","कॉइन","କଏନ୍")} = ₹1</small></summary>
   <p>{w("500 once per account, then 1–100 per completed, paid Razorpay order. Refunds remove the award. Redemption is unavailable.","एक बार 500 और हर पूरे भुगतान वाले Razorpay ऑर्डर पर 1–100। रिफ़ंड पर कॉइन हटेंगे। अभी इस्तेमाल उपलब्ध नहीं।","ଥରେ ୫୦୦ ଏବଂ ପ୍ରତି ସମ୍ପୂର୍ଣ୍ଣ Razorpay ପେମେଣ୍ଟ ଅର୍ଡରରେ ୧–୧୦୦। ଫେରସ୍ତ ହେଲେ କଏନ୍ ହଟିବ। ବ୍ୟବହାର ଏବେ ଉପଲବ୍ଧ ନାହିଁ।")}</p>
   <ul><li><span>{w("Welcome","स्वागत","ସ୍ୱାଗତ")}</span><b>+{wallet.coins.welcome}</b></li>{wallet.coins.awards.map(a=><li key={a.orderNumber}><span>{a.orderNumber}</span><b>+{a.coins}</b></li>)}</ul>
  </details>}
  {wallet?.pilot.enabled && wallet.pilot.topUpRemaining > 0 && <div className="pilot-wallet-topup"><label htmlFor="test-credit"><UiText text={"Add test credit · ₹"}/>{wallet.pilot.topUpRemaining}{" "}<UiText text={"available"}/><input id="test-credit" type="number" min={1} max={Math.min(500, wallet.pilot.topUpRemaining)} step={1} value={amount} disabled={busy} onChange={e => { setAmount(Number(e.target.value)); requestId.current = null; }}/></label><button type="button" className="button button-small" disabled={busy || !Number.isInteger(amount) || amount < 1 || amount > wallet.pilot.topUpRemaining} onClick={addCredit}>{busy ? "Adding…" : <UiText text="Add test money"/>}</button><small><UiText text="No real charge or bank transfer."/></small></div>}{wallet?.pilot.enabled && wallet.pilot.topUpRemaining === 0 && <p><UiText text="All ₹500 of extra test credit has been added."/></p>}{message && <p role="status"><UiText text={message}/></p>}{error && <p role="alert">{error}</p>}<h3>{w("Wallet activity","वॉलेट गतिविधि","ୱାଲେଟ୍ କାରବାର")}</h3>{wallet?.entries.length ? <ul>{wallet.entries.slice(0,expanded?undefined:6).map(entry => <li key={entry.id}><span>{entry.description}<small>{new Date(entry.createdAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"})} <UiText text="IST"/></small></span><b className={entry.direction === "CREDIT" ? "wallet-credit" : "wallet-debit"}><UiText text={entry.direction === "CREDIT" ? "+" : "−"}/>₹{entry.amount.toFixed(2)}</b></li>)}</ul> : <p className="customer-wallet-empty"><UiText text={"Your credit and reservation activity will appear here."}/></p>}
  {wallet&&(!expanded&&wallet.entries.length>6||expanded&&wallet.next)&&<button className="plain-button" type="button" disabled={busy} onClick={()=>expanded?void older():expand(true)}>{w("Show more","और देखें","ଅଧିକ ଦେଖନ୍ତୁ")}</button>}</section>;
}
