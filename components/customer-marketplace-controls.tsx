"use client";
import {FavouriteHeart} from "@/components/favourite-heart";
import { mealDayCutoff } from "@/lib/meal-day-cancellation";
import {CancellationForm} from "./cancellation-form";
import {useOrderGreeting} from "@/components/order-greeting";

import { CheckoutReview, useCheckoutQuote } from "@/components/checkout-review";
import {useAddressDeliveryAvailability} from "./saved-delivery-address";
import { UiText,useUiLanguage } from "@/components/ui-language";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export { WeeklyPlanPicker } from "@/components/weekly-plan-picker";

export function CustomerDeliveryPin({ initialPinned = false, manage = false }: { initialPinned?: boolean; manage?: boolean }) {
  const [pinned, setPinned] = useState(initialPinned);

  useEffect(() => {
    if (initialPinned) return;
    const controller = new AbortController();
    fetch("/api/customer/address/location", { cache: "no-store", signal: controller.signal })
      .then(async response => response.ok ? response.json() : null)
      .then(data => { if (!controller.signal.aborted) setPinned(Boolean(data?.pinned)); })
      .catch(() => {});
    return () => controller.abort();
  }, [initialPinned]);

  if (pinned && !manage) return null;
  return <aside className="customer-pin-card">
    <div><strong><UiText text="Delivery address"/></strong><span><UiText text="Manage your address and map pin in Settings."/></span></div>
    <a href="/account/settings#delivery-address" className="button button-small"><UiText text="Update delivery location"/></a>
  </aside>;
}

export function PlaceOrderButton({ menuId, quantity,mealName,serviceDate,onOrdered }: { menuId: string; quantity:number;onOrdered:()=>void;mealName?:string;serviceDate?:string }) {
  const router = useRouter();

  const [deliveryRetry,setDeliveryRetry]=useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  const [checkoutOpen,setCheckoutOpen]=useState(false);
  const checkoutDialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(checkoutOpen)checkoutDialog.current?.showModal();else checkoutDialog.current?.close();},[checkoutOpen]);
  const review = useCheckoutQuote(checkoutOpen?{ menuIds: [menuId], quantity }:null);
  const delivery = useAddressDeliveryAvailability(menuId, checkoutOpen ? review.quote?.addressId ?? review.addressId : undefined, deliveryRetry);

  const greet=useOrderGreeting();
  async function placeOrder() {
    if (!review.quote || busy) return;
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      const response = await fetch("/api/marketplace/orders", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menuId, quantity, cod:review.quote.cod,skipWallet:review.quote.skipWallet, quoteId: review.quote.quoteId, addressId: review.quote.addressId, couponCode: review.quote.couponCode }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not place this order.");
      setMessage(greet("ORDER_PLACED") + (data.amountDue>0 ? review.quote.cod ? " Pay by UPI at delivery." : " ₹"+data.amountDue+" remains due." : " Paid with wallet credit."));
      window.dispatchEvent(new Event("paustik-wallet-updated"));
      onOrdered();
      router.push(data.amountDue>0 && data.orderId ? "/customer/orders#order-"+encodeURIComponent(data.orderId) : "/customer/orders#order-history");
      router.refresh();
    } catch (cause) {
      setError(true);
      setMessage(cause instanceof Error ? cause.message : "Could not place this order.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="customer-order-action">
    <dialog ref={checkoutDialog} className="meal-checkout-panel meal-order-modal" aria-labelledby={"single-checkout-"+menuId} onCancel={()=>setCheckoutOpen(false)} onClose={()=>setCheckoutOpen(false)}>
      <header className="meal-order-modal-header">
        <div><h2 id={"single-checkout-"+menuId}><UiText text="Single meal checkout"/></h2><p><UiText text="One delivery date · No subscription"/></p></div>
        <button type="button" className="meal-order-modal-back" disabled={busy} onClick={()=>setCheckoutOpen(false)} autoFocus><UiText text="Back to cart"/></button>
      </header>
      <div className="meal-order-modal-body">
        <p className="meal-order-item"><strong>{mealName}</strong>{serviceDate&&<> · {serviceDate}</>} · {quantity} <UiText text={quantity===1?"serving":"servings"}/></p>
        {checkoutOpen&&<CheckoutReview review={review}/>}
        {!review.addressBlocked&&<p className="meal-delivery-status" role="status"><UiText text={delivery?.message??"Checking delivery partners…"}/></p>}
        {message&&<p role="alert">{message}</p>}
        <div className="customer-order-controls">
          <button type="button" className="button" disabled={busy||!delivery?.available||review.savingEmails || !review.quote} onClick={()=>void placeOrder()}><UiText text={busy?"Saving…":"Place order"}/></button>
        </div>
      </div>
    </dialog>
    <button type="button" className="button" onClick={()=>{setMessage("");review.setCod(false);setCheckoutOpen(true);}} disabled={busy}>
      <UiText text="Pay to reserve meal"/> →
    </button>
    <button type="button" className="button button-quiet" disabled={busy} onClick={()=>{setMessage("");review.setCod(true);setCheckoutOpen(true);}}><UiText text="Pay on delivery (UPI)"/> →</button>
    {<p className="customer-order-message" role="status"><UiText text={delivery?.message??"Checking delivery partners…"}/></p>}
    {delivery&&!delivery.available&&<div className="delivery-empty-actions"><p><UiText text="Delivery is not confirmed yet. Check again or choose another menu time or kitchen."/></p><button type="button" className="plain-button" onClick={()=>setDeliveryRetry(n=>n+1)}><UiText text="Check delivery again"/></button><a className="text-link" href="/customer/dashboard#customer-discover"><UiText text="Explore kitchens"/> →</a></div>}
    {message && <p className={"customer-order-message " + (error ? "is-error" : "")}><UiText text={message}/></p>}
  </div>;
}

export { PilotCustomerWallet as CustomerWallet } from "@/components/pilot-customer-wallet";

export function FavoriteKitchenButton({ kitchenId, initiallySaved = false, compact = false }: { kitchenId: string; initiallySaved?: boolean; compact?: boolean }) {
  const router = useRouter();
  const {t}=useUiLanguage();
  const [saved, setSaved] = useState(initiallySaved);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function toggle() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/customer/favorites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kitchenId, favorite: !saved }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update your favourite kitchens.");
      setSaved(data.saved);
      setMessage(data.message);
      window.dispatchEvent(new Event("paustik-wallet-updated"));
      router.refresh();
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "Could not update your favourite kitchens."); }
    finally { setBusy(false); }
  }
  return <div className={"favorite-kitchen-action"+(compact?" favorite-kitchen-compact":"")}><button type="button" aria-pressed={saved} onClick={toggle} disabled={busy} aria-label={compact?t(busy?"Saving…":saved?"♥ Mother saved":"♡ Save this mother"):undefined} title={compact?t(saved?"♥ Mother saved":"♡ Save this mother"):undefined}>{busy?<span aria-hidden="true">…</span>:<FavouriteHeart saved={saved}/>} {!compact&&<UiText text={busy?"Saving…":saved?"Mother saved":"Save this mother"}/>}</button>{message && <small role="status"><UiText text={message}/></small>}</div>;
}

export function CancelOrderButton({ orderId, scheduledFor, orderStatus, weekly = false, cutoffOverride, pauseOrderIds, fullSubscription=false, reservation=false }: {
  orderId: string; scheduledFor: string; orderStatus: string; weekly?: boolean; cutoffOverride?: string; pauseOrderIds?: string[]; fullSubscription?:boolean; reservation?:boolean;
}) {
  const {locale}=useUiLanguage();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [confirming,setConfirming]=useState(false);
  const pause = Boolean(pauseOrderIds?.length);

  const cutoff = mealDayCutoff(new Date(scheduledFor), cutoffOverride ? new Date(cutoffOverride) : null).getTime();
  const [openCutoff,setOpenCutoff]=useState(false);
  useEffect(() => {
    let timer:ReturnType<typeof setTimeout>;
    const refresh = () => {
      const remaining = cutoff - Date.now();
      setOpenCutoff(remaining > 0);
      if (remaining > 0) timer = setTimeout(refresh, Math.min(remaining, 2_147_483_647));
    };
    timer = setTimeout(refresh,0);
    return () => clearTimeout(timer);
  }, [cutoff]);
  const eligible = ["ORDER_PLACED", "CONFIRMED"].includes(orderStatus);
  const [refundQuote,setRefundQuote]=useState({quote:"",summary:"",wallet:false,canChoose:false});
  const {language:refundLanguage}=useUiLanguage();
  const rw=(en:string,hi:string,or:string)=>refundLanguage==="hi"?hi:refundLanguage==="or"?or:en;
  const action = pause ? (fullSubscription ? rw("Cancel subscription","सदस्यता रद्द करें","ସଦସ୍ୟତା ବାତିଲ କରନ୍ତୁ") : "Pause eligible meals") : weekly ? "Skip meal" : reservation ? rw("Cancel reservation","आरक्षण रद्द करें","ବୁକିଂ ବାତିଲ କରନ୍ତୁ") : "Cancel order";
  if (!eligible) return null;
  const cutoffAt = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(cutoff));
  async function cancelDay(reason?:string,wallet=reason?refundQuote.wallet:false) {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/customer/orders/" + encodeURIComponent(orderId) + "/cancel?refund="+(wallet?"wallet":"source") + (reason ? "" : "&preview=1") + (pause ? "&pause=1" : ""), {
        method: "POST",
        headers: {"Content-Type":"application/json", ...(wallet?{"x-paustik-pay-credit":"purchase-only-v1"}:{}),...(reason ? {"x-refund-quote":refundQuote.quote,"x-cancellation-reason":reason} : {})},
        body: pause ? JSON.stringify(pauseOrderIds) : undefined,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not cancel this meal day.");
      if (!reason) {
        const sum=(key:string)=>"₹"+(data.refunds.reduce((n:number,row:Record<string,number>)=>n+row[key],0)/100).toFixed(2);
        setRefundQuote({quote:data.quote,wallet,canChoose:data.creditEnabled&&(wallet||data.refunds.some((r:{gatewayPaise:number})=>r.gatewayPaise>0)),summary:"Refund "+sum("totalPaise")+" · Paustik Pay "+sum("walletPaise")+" · Original online payment "+sum("gatewayPaise")+" · Fee "+sum("feePaise")});
        setConfirming(true);
        return;
      }
      setMessage(pause ? (fullSubscription ? rw("Subscription cancelled.","सदस्यता रद्द हो गई।","ସଦସ୍ୟତା ବାତିଲ ହେଲା।") : "Eligible meal days were paused.") : data.message);
      setConfirming(false);
      window.dispatchEvent(new Event("paustik-wallet-updated"));
      router.refresh();
    } catch (cause) { setConfirming(false); setMessage(cause instanceof Error ? cause.message : "Could not cancel this meal day."); }
    finally { setBusy(false); }
  }
  return <div className="customer-cancel-action">
    {!pause && <small><UiText text={weekly ? "Skip by" : "Cancel by"}/> {cutoffAt}</small>}
    <button className="button button-small button-quiet" type="button" onClick={()=>void cancelDay()} disabled={busy||!openCutoff}>
      <UiText text={busy ? "Updating…" : action}/>
    </button>
    {confirming&&refundQuote.canChoose&&<div className="pk-refund-choice"><div><button type="button" aria-pressed={!refundQuote.wallet} disabled={busy} onClick={()=>void cancelDay(undefined,false)}>{rw("Refund to source","मूल खाते में","ମୂଳ ଖାତାକୁ")}</button><button type="button" aria-pressed={refundQuote.wallet} disabled={busy} onClick={()=>void cancelDay(undefined,true)}>{rw("Refund to wallet","वॉलेट में","ୱାଲେଟକୁ")}</button></div>{refundQuote.wallet&&<small>{rw("Credit my eligible refund to Paustik Pay for future purchases only. No cash withdrawal.","मेरा पात्र रिफंड केवल अगली खरीद के लिए Paustik Pay में दें। नकद निकासी नहीं।","ମୋ ଯୋଗ୍ୟ ଫେରସ୍ତ ଟଙ୍କା କେବଳ ଆଗାମୀ କିଣାକିଣି ପାଇଁ Paustik Pay ରେ ଦିଅନ୍ତୁ। ନଗଦ ଉଠାଣ ନାହିଁ।")}</small>}</div>}
    {confirming && <CancellationForm busy={busy} title={action} customerRefund walletRefund={refundQuote.wallet}
      description={refundQuote.summary+". "+(refundQuote.wallet?rw("Confirm wallet credit for these cancellations?","वॉलेट में रिफंड की पुष्टि करें?","ୱାଲେଟ୍ ରେ ଫେରସ୍ତ ନିଶ୍ଚିତ କରିବେ କି?"):pause ? "Release the dates still inside the cancellation window. Other deliveries will go ahead. Eligible refunds return to the original payment method, less up to ₹5 per meal."
        : "Release this delivery? The eligible refund returns to the original payment method, less up to ₹5.")}
      onClose={()=>setConfirming(false)} onConfirm={reason=>void cancelDay(reason)}/>}
    {message && <small role="status"><UiText text={message}/></small>}
  </div>;
}

export { OrderTracking as CustomerDeliveryTracking } from "@/components/order-tracking";
