"use client";
import {CoinRewardsPanel} from "./coin-rewards-panel";
import {loadCheckout} from "./razorpay-payment";
import {useOfferWords} from "./coupon-shelf";
import { UiText } from "@/components/ui-language";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
type Wallet = { rewardsEnabled?:boolean; held?:number;coins?:{uses:{orderNumber:string;coins:number;released:boolean;pending:boolean}[];welcome:number;total:number;awards:{orderNumber:string;coins:number}[]};testHistory?:boolean;next?:string|null;balance: number; pilot: { enabled: boolean; topUpRemaining: number }; entries: { id: string; direction: string; amount: number; createdAt:string;description: string;orderNumber?:string|null }[] };
export function PilotCustomerWallet() {
  const w=useOfferWords();
  const [expanded,expand]=useState(false);
  const [wallet, setWallet] = useState<Wallet | null>(null); const [amount, setAmount] = useState(100); const [busy, setBusy] = useState(false); const [message, setMessage] = useState(""); const [error, setError] = useState(""); const requestId = useRef<string | null>(null); const router = useRouter();
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const r = await fetch("/api/customer/wallet", { cache: "no-store" }); const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Wallet could not load.");
        if (active) setWallet(data);
      } catch (e) { if (active) setError(e instanceof Error ? e.message : "Wallet could not load."); }
    }
    void load(); const refresh = () => { void load(); }; window.addEventListener("paustik-wallet-updated", refresh); return () => { active = false; window.removeEventListener("paustik-wallet-updated", refresh); };
  }, []);
  async function addCredit(){
    setBusy(true);setMessage("");setError("");requestId.current??=crypto.randomUUID();
    const send=async(body:unknown)=>{
      const r=await fetch("/api/customer/wallet",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const d=await r.json();
      if(!r.ok)throw Error(d.error||"Test checkout unavailable.");
      return d;
    };
    try{
      await loadCheckout();
      const d=await send({action:"topup",amount,requestId:requestId.current});
      if(!window.Razorpay||!d.key.startsWith("rzp_test_")||d.amount!==amount*100)throw Error("Test checkout unavailable.");
      const checkout=new window.Razorpay({key:d.key,amount:d.amount,currency:"INR",order_id:d.providerOrderId,name:"Paustik Pay",description:"Test top-up · no real money",theme:{color:"#155443"},
        handler:async(result:{razorpay_payment_id:string;razorpay_signature:string})=>{
          try{
            const confirmation=await send({action:"confirm",order:d.providerOrderId,payment:result.razorpay_payment_id,signature:result.razorpay_signature});
            setMessage(confirmation.paid?"Test credit confirmed. No real money added.":"Awaiting capture. Check wallet activity.");
          }catch{setError("Check wallet activity before retrying.")}
          finally{requestId.current=null;setBusy(false);window.dispatchEvent(new Event("paustik-wallet-updated"));router.refresh()}
        },
        modal:{ondismiss:()=>setBusy(false)}
      });
      checkout.on("payment.failed",()=>{setBusy(false);setError("Test payment failed.")});
      checkout.open();
    }catch(e){setBusy(false);setError(e instanceof Error?e.message:"Could not open test checkout.")}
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
  return <section className="customer-wallet" id="wallet-section" aria-label="Paustik wallet"><div className="customer-wallet-heading"><div><span className="eyebrow">{wallet?.pilot.enabled ? <UiText text="Pilot test wallet"/> : w("INR · Wallet history","INR · वॉलेट विवरण","INR · ୱାଲେଟ୍ ବିବରଣୀ")}</span><h2><UiText text="Your Paustik wallet"/></h2><details><summary>{w("Credit & refund rules","क्रेडिट और रिफ़ंड","କ୍ରେଡିଟ୍ ଓ ଫେରସ୍ତ")}</summary><p>{wallet?.pilot.enabled ? w("Test credit has no cash value.","टेस्ट क्रेडिट का नकद मूल्य नहीं है।","ପରୀକ୍ଷା କ୍ରେଡିଟର କୌଣସି ନଗଦ ମୂଲ୍ୟ ନାହିଁ।") : w("Skip an eligible meal before its cutoff and before preparation. The fee is up to ₹5 per cancelled meal day. Undelivered orders are automatically cancelled without a fee after a two-hour delay. Wallet credit returns to Paustik Pay and online payments return to the original payment method.", "तय समय और तैयारी शुरू होने से पहले पात्र भोजन रद्द करें। हर रद्द दिन पर अधिकतम ₹5 शुल्क है। दो घंटे की देरी पर बिना शुल्क ऑर्डर स्वतः रद्द होता है। वॉलेट क्रेडिट Paustik Pay में और ऑनलाइन भुगतान मूल भुगतान माध्यम में वापस जाता है।", "ନିର୍ଦ୍ଧାରିତ ସୀମା ଓ ରୋଷେଇ ଆରମ୍ଭ ପୂର୍ବରୁ ଯୋଗ୍ୟ ଭୋଜନ ବାତିଲ କରନ୍ତୁ। ପ୍ରତି ବାତିଲ ଦିନ ପାଇଁ ସର୍ବାଧିକ ₹୫ ଶୁଳ୍କ। ଦୁଇ ଘଣ୍ଟା ବିଳମ୍ବରେ ବିନା ଶୁଳ୍କରେ ଅର୍ଡର ଆପେ ବାତିଲ ହୁଏ। ୱାଲେଟ୍ କ୍ରେଡିଟ୍ Paustik Payକୁ ଓ ଅନଲାଇନ୍ ଦେୟ ମୂଳ ମାଧ୍ୟମକୁ ଫେରେ।")}</p></details></div><strong aria-label="Wallet balance">{wallet ? `₹${(wallet.testHistory&&!wallet.pilot.enabled?0:wallet.balance).toFixed(2)}` : <UiText text="Loading…"/>}</strong></div>
  {!!wallet?.held&&<p>{w("Reserved for ASAP Delivery","ASAP डिलीवरी के लिए आरक्षित","ASAP ଡେଲିଭରି ପାଇଁ ସଂରକ୍ଷିତ")} · ₹{wallet.held.toFixed(2)}</p>}
  {wallet?.testHistory&&!wallet.pilot.enabled&&<p className="pk-review">₹{wallet.balance.toFixed(2)} · {w("Wallet on hold for review. Pay separately via Razorpay.","वॉलेट की समीक्षा जारी है। Razorpay से अलग भुगतान करें।","ୱାଲେଟ୍ ଯାଞ୍ଚ ଚାଲିଛି। ରେଜରପେ ଦ୍ୱାରା ଅଲଗା ଦେୟ ଦିଅନ୍ତୁ।")}</p>}
  {wallet?.rewardsEnabled&&<CoinRewardsPanel/>}
  {wallet?.coins&&!wallet.rewardsEnabled&&<details className="pk-coins" open><summary><UiText text="Paustik Coins"/> · {wallet.coins.total} · ₹{(wallet.coins.total/100).toFixed(2)} <small>100 {w("coins","कॉइन","କଏନ୍")} = ₹1</small></summary>
   <p>{w("500 welcome coins once. Earn 1–100 on eligible paid deliveries. Use coins for delivery fees instead of a coupon.","एक बार 500 स्वागत कॉइन। योग्य भुगतान वाली डिलीवरी पर 1–100 कॉइन। डिलीवरी शुल्क पर कूपन की जगह कॉइन लगाएँ।","ପ୍ରଥମେ ଥରେ ୫୦୦ କଏନ୍। ଯୋଗ୍ୟ ପେଡ୍ ଡେଲିଭରିରେ ୧–୧୦୦ କଏନ୍। ଡେଲିଭରି ଶୁଳ୍କରେ କୁପନ ବଦଳରେ କଏନ୍ ଲଗାନ୍ତୁ।")}</p>
   <ul><li><span>{w("Welcome","स्वागत","ସ୍ୱାଗତ")}</span><b>+{wallet.coins.welcome}</b></li>{wallet.coins.uses?.map(u=><li key={"use"+u.orderNumber}><span>{u.orderNumber} · {u.released?w("Released","वापस","ଫେରସ୍ତ"):u.pending?w("Reserved","आरक्षित","ସଂରକ୍ଷିତ"):w("Used","इस्तेमाल","ବ୍ୟବହୃତ")}</span><b>{u.released?"":"−"}{u.coins}</b></li>)}{wallet.coins.awards.map(a=><li key={a.orderNumber}><span>{a.orderNumber}</span><b>+{a.coins}</b></li>)}</ul>
  </details>}
  {wallet&&<details className="pk-money"><summary>{w("Add money","पैसे जोड़ें","ଟଙ୍କା ଯୋଡ଼ନ୍ତୁ")}</summary>
    {!wallet.pilot.enabled?<p>{w("Deposits aren’t available yet. Eligible wallet credit is applied at meal and product checkout. Choose wallet credit separately for ASAP Delivery.","अभी पैसे जोड़ना उपलब्ध नहीं है। भोजन और उत्पाद पर योग्य वॉलेट क्रेडिट अपने आप लगेगा। ASAP डिलीवरी के लिए वॉलेट चुनें।","ଏବେ ଟଙ୍କା ଯୋଡ଼ି ହେବ ନାହିଁ। ଭୋଜନ ଓ ଉତ୍ପାଦ ପାଇଁ ଯୋଗ୍ୟ ୱାଲେଟ୍ କ୍ରେଡିଟ୍ ଆପେ ଲାଗେ। ASAP ଡେଲିଭରି ପାଇଁ ୱାଲେଟ୍ ବାଛନ୍ତୁ।")}</p>:wallet.pilot.topUpRemaining>0&&<div className="pilot-wallet-topup"><div>{[1,100,200,500].map(n=><button type="button" key={n} disabled={busy||n>wallet.pilot.topUpRemaining} aria-pressed={n===amount} onClick={()=>{setAmount(n);requestId.current=null}}>₹{n}</button>)}</div><label htmlFor="test-credit"><UiText text={"Add test credit · ₹"}/>{wallet.pilot.topUpRemaining}{" "}<UiText text={"available"}/><input id="test-credit" type="number" min={1} max={Math.min(500, wallet.pilot.topUpRemaining)} step={1} value={amount} disabled={busy} onChange={e => { setAmount(Number(e.target.value)); requestId.current = null; }}/></label><button type="button" className="button button-small" disabled={busy || !Number.isInteger(amount) || amount < 1 || amount > wallet.pilot.topUpRemaining} onClick={addCredit}>{busy ? "Adding…" : <UiText text="Add test money"/>}</button><small><UiText text="No real charge or bank transfer."/></small></div>}</details>}{wallet?.pilot.enabled && wallet.pilot.topUpRemaining === 0 && <p><UiText text="All ₹500 of extra test credit has been added."/></p>}{message && <p role="status"><UiText text={message}/></p>}{error && <p role="alert">{error}</p>}<h3>{w("Wallet activity","वॉलेट गतिविधि","ୱାଲେଟ୍ କାରବାର")}</h3>{wallet?.entries.length ? <ul>{wallet.entries.slice(0,expanded?undefined:6).map(entry => <li key={entry.id}><span>{entry.description}{entry.orderNumber&&<small>{entry.orderNumber}</small>}<small>{new Date(entry.createdAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"})} <UiText text="IST"/></small></span><b className={entry.direction === "CREDIT" ? "wallet-credit" : "wallet-debit"}><UiText text={entry.direction === "CREDIT" ? "+" : "−"}/>₹{entry.amount.toFixed(2)}</b></li>)}</ul> : <p className="customer-wallet-empty"><UiText text={"Your credit and reservation activity will appear here."}/></p>}
  {wallet&&(!expanded&&wallet.entries.length>6||expanded&&wallet.next)&&<button className="plain-button" type="button" disabled={busy} onClick={()=>expanded?void older():expand(true)}>{w("Show more","और देखें","ଅଧିକ ଦେଖନ୍ତୁ")}</button>}</section>;
}
