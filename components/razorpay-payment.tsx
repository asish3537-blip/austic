"use client";
import {PaustikPayQr} from "./paustik-pay-qr";
import {SlideAction} from "./slide-action";
import { UiText, useUiLanguage } from "@/components/ui-language";
import { useEffect,useRef,useState } from "react";
import { useRouter } from "next/navigation";
type Result = { razorpay_payment_id: string; razorpay_signature: string };
type Checkout = { open(): void; on(name: string, callback: () => void): void };
declare global { interface Window { Razorpay?: new (options: Record<string, unknown>) => Checkout } }
let loading: Promise<void> | null = null;
export function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  if (!loading) loading = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => { loading = null; script.remove(); reject(new Error("Could not load checkout. Please retry.")); };
    document.head.appendChild(script);
  });
  return loading;
}
type PaymentTarget=({orderId:string;walletDuePaise?:number}|{subscriptionId:string;test?:boolean;fullPlan?:boolean;walletDuePaise?:never})&{onPaid?:()=>void;launchOnce?:boolean;expectedPaise?:number;onSettled?:()=>void};
export function RazorpayPayment({onPaid,walletDuePaise,launchOnce,expectedPaise,onSettled,...target}:PaymentTarget) {
  const weekly = "subscriptionId" in target;
  const [busy, setBusy] = useState(false);
  const {language}=useUiLanguage();
  const [closed,setClosed]=useState(false);
  function showRefund(r:{walletCredited?:boolean;refundPending?:boolean;refundProcessed?:boolean;refundReviewRequired?:boolean}){
    if(r.walletCredited){setClosed(true);setMessage("Refund credited to Paustik Pay for future orders.");notifyRefresh();router.refresh();return true;}
    if(!r.refundPending&&!r.refundProcessed&&!r.refundReviewRequired)return false;
    const words=r.refundReviewRequired?
      ["Refund needs review. Contact support before paying again.","रिफंड की समीक्षा ज़रूरी है। दोबारा भुगतान से पहले सहायता लें।","ଫେରସ୍ତ ଯାଞ୍ଚ ଆବଶ୍ୟକ। ପୁଣି ଦେୟ ଦେବା ପୂର୍ବରୁ ସହାୟତା ନିଅନ୍ତୁ।"]:
      r.refundProcessed?
      ["Refund processed to the original payment method.","मूल भुगतान माध्यम पर रिफंड भेज दिया गया है।","ମୂଳ ଦେୟ ମାଧ୍ୟମକୁ ଟଙ୍କା ଫେରସ୍ତ ପଠାଯାଇଛି।"]:
      ["Cancelled items will be refunded to the original payment method.","रद्द आइटम का रिफंड मूल भुगतान माध्यम पर मिलेगा।","ବାତିଲ ଆଇଟମର ଟଙ୍କା ମୂଳ ଦେୟ ମାଧ୍ୟମକୁ ଫେରିବ।"];
    setClosed(true);
    setMessage(words[language==="hi"?1:language==="or"?2:0]);
    notifyRefresh();
    router.refresh();
    return true;
  }
  const [paid,setPaid]=useState(false);
  const [message, setMessage] = useState("");
  const [walletQuote,setWalletQuote]=useState<number|null>(null);const [walletApplied,setWalletApplied]=useState(false);
  const router = useRouter();
  function notifyRefresh(){
    window.dispatchEvent(new Event("paustik-cart-refresh"));window.dispatchEvent(new Event("paustik-wallet-updated"));window.dispatchEvent(new Event("paustik-orders-refresh"));window.dispatchEvent(new Event("paustik-notifications-changed"));
  }
  async function reviewWallet(){
    if(!walletDuePaise||!("orderId" in target))return;
    setBusy(true);setMessage("");
    try{const r=await fetch("/api/customer/wallet?summary=1",{cache:"no-store"}),v=await r.json();if(!r.ok)throw Error("Wallet could not load.");
      const amount=Math.min(walletDuePaise,Math.round(Number(v.balance)*100));if(!Number.isSafeInteger(amount)||amount<=0)throw Error("No eligible Paustik Pay balance is available.");setWalletQuote(amount);
    }catch(e){setMessage(e instanceof Error?e.message:"Wallet is unavailable.");}finally{setBusy(false);}
  }
  async function applyWallet(){
    if(!walletQuote||!("orderId" in target))return;
    setBusy(true);setMessage("");
    try{const r=await fetch("/api/customer/order-wallet",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderId:target.orderId,amountPaise:walletQuote})}),v=await r.json();
      if(!r.ok)throw Error(v.error||"Could not apply wallet. Refresh before trying again.");
      setWalletApplied(true);setWalletQuote(null);setPaid(Boolean(v.paid));setMessage(v.paid?"Payment verified using Paustik Pay.":"Wallet applied. Pay the remaining ₹"+(v.remainingPaise/100).toFixed(2)+" securely.");notifyRefresh();if(v.paid)onPaid?.();router.refresh();
    }catch(e){setWalletQuote(null);setMessage(e instanceof Error?e.message:"Wallet could not be applied.");}finally{setBusy(false);}
  }
  async function request(body: unknown) {
    const r = await fetch(weekly ? "/api/customer/weekly-payment" : "/api/customer/razorpay", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json(); if (!r.ok) throw new Error(d.error || "Payment request failed."); return d;
  }
  async function pay() {
    setBusy(true); setMessage("");
    try {
      await loadCheckout();
      const d = await request({ action: "checkout", ...target, ...(!weekly&&expectedPaise!==undefined?{expectedPaise}:{}) });
      if(expectedPaise!==undefined&&(d.amount!==expectedPaise||d.currency!=="INR"))throw new Error("Payment amount changed. Check your cart before continuing.");
      if (!window.Razorpay) throw new Error("Checkout is unavailable.");
      const checkout = new window.Razorpay({
        key: d.key, amount: d.amount, currency: d.currency, order_id: d.providerOrderId,
        name: "PAUSTIK", image: window.location.origin + "/icons/pausstik-app-192.png", description: d.description, theme: { color: "#17553e" },
        handler: async (result: Result) => {
          try {
            const confirmation = await request({ action: "confirm", ...target, ...(weekly ? { providerOrderId:d.providerOrderId } : {}), paymentId: result.razorpay_payment_id, signature: result.razorpay_signature });
            if(showRefund(confirmation))return;
            setMessage(confirmation.paid ? "Payment confirmed." : confirmation.checkoutChanged ? "Your meal plan changed. Open a new weekly checkout for the remaining days." : "Payment is awaiting capture. Check your orders again shortly.");
            if(confirmation.paid){setPaid(!weekly);if(!confirmation.refundPending&&!confirmation.refundReviewRequired&&!confirmation.checkoutChanged)onPaid?.();notifyRefresh();}
            router.refresh();
          } catch (e) { setMessage(e instanceof Error ? e.message + " Keep your payment reference if money was debited." : "Confirmation pending. Contact support."); }
          finally { setBusy(false);onSettled?.(); }
        },
        modal: { ondismiss: () => { setBusy(false);onSettled?.(); setMessage("Checkout closed. Refresh orders before retrying if money was debited."); router.refresh(); } },
      });
      checkout.on("payment.failed", () => { setBusy(false);onSettled?.(); setMessage("Payment did not complete. Check your UPI app or bank before retrying."); });
      checkout.open();
    } catch (e) { setMessage(e instanceof Error ? e.message : "Could not open payment."); setBusy(false);onSettled?.(); }
  }
  const launched=useRef(false);
  useEffect(()=>{
    // Mounted only by a completed payment gesture. Never resume payment on a page reload.
    if(!launchOnce||launched.current)return;
    launched.current=true;void pay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[launchOnce]);
  if(launchOnce)return <p role="status">{message||<UiText text="Opening payment…"/>}</p>;
  async function reconcile() {
    setBusy(true); setMessage("");
    try { const d = await request({ action: "reconcile", ...target }); if(showRefund(d))return; if(d.paid){setPaid(!weekly);if(!d.refundPending&&!d.refundReviewRequired&&!d.checkoutChanged)onPaid?.();notifyRefresh();}setMessage(d.paid ? "Payment confirmed. Refreshing your order." : "No captured payment found yet. Check your bank before retrying."); router.refresh(); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Could not check payment."); }
    finally { setBusy(false); }
  }
  if(closed)return <div className="upi-payment"><p role="status">{message}</p><button type="button" className="plain-button" disabled={busy} onClick={reconcile}><UiText text="Already paid? Check status"/></button></div>;
  return <div className="upi-payment">{paid?<p role="status"><UiText text="Payment confirmed."/></p>:<SlideAction label={busy ? "Processing…" : weekly ? (target.test ? "Pay weekly balance · Test" : target.fullPlan?"Pay subscription total":"Pay weekly balance") : "Pay securely"} onConfirm={()=>void pay()} disabled={busy}/>}{!!walletDuePaise&&!paid&&!walletApplied&&<div className="sf-actions">
    {walletQuote===null?<button type="button" className="button button-quiet" disabled={busy} onClick={()=>void reviewWallet()}><UiText text="Use Paustik Pay wallet"/></button>:<><p><UiText text="Apply wallet credit"/> · ₹{(walletQuote/100).toFixed(2)}</p>{"orderId" in target&&walletQuote===walletDuePaise&&<PaustikPayQr orderId={target.orderId} amount={walletQuote}/>}<button type="button" className="button button-small" disabled={busy} onClick={()=>void applyWallet()}><UiText text="Confirm wallet payment"/></button><button type="button" className="plain-button" disabled={busy} onClick={()=>setWalletQuote(null)}><UiText text="Cancel"/></button></>}
  </div>}<button type="button" className="plain-button" disabled={busy||paid} onClick={reconcile}><UiText text="Already paid? Check status"/></button>{message && <p role="status"><UiText text={message}/></p>}</div>;
}

