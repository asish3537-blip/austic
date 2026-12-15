"use client";

import { CheckoutReview, useCheckoutQuote } from "@/components/checkout-review";
import { UiText,useUiLanguage } from "@/components/ui-language";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type PinState = "loading" | "ready" | "missing" | "saving" | "error";
export { WeeklyPlanPicker } from "@/components/weekly-plan-picker";

export function CustomerDeliveryPin({ initialPinned = false, manage = false }: { initialPinned?: boolean; manage?: boolean }) {
  const [state, setState] = useState<PinState>(initialPinned ? "ready" : "loading");
  const [message, setMessage] = useState("");
  const [pinCode, setPinCode] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (initialPinned && !manage) return;
    let active = true;
    fetch("/api/customer/address/location", { cache: "no-store" })
      .then(async (response) => ({ response, data: await response.json() }))
      .then(({ response, data }) => {
        if (!active) return;
        setState(response.ok && data.pinned ? "ready" : "missing");
        if (manage && response.ok) setPinCode(data.pinCode ?? null);
      })
      .catch(() => { if (active) setState("missing"); });
    return () => { active = false; };
  }, [initialPinned, manage]);

  function savePin() {
    setMessage("");
    if (!navigator.geolocation) {
      setState("error");
      setMessage("This device cannot provide browser location.");
      return;
    }
    setState("saving");
    navigator.geolocation.getCurrentPosition(async (position) => {
      try {
        const response = await fetch("/api/customer/address/location", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ latitude: position.coords.latitude, longitude: position.coords.longitude, consent: true }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not save the delivery pin.");
        setState("ready");
        setMessage(data.message);
        window.dispatchEvent(new Event("paustik-wallet-updated"));
        router.refresh();
      } catch (error) {
        setState("error");
        setMessage(error instanceof Error ? error.message : "Could not save the delivery pin.");
      }
    }, (error) => {
      setState("error");
      setMessage(error.code === error.PERMISSION_DENIED ? "Location permission was declined. Enable it in your browser settings to set a delivery pin." : "Could not read your location. Try again when GPS is available.");
    }, { enableHighAccuracy: true, maximumAge: 300000, timeout: 15000 });
  }

  if(state === "ready" && !manage) return null;
  return <aside className={"customer-pin-card " + (state === "ready" ? "is-ready" : "")}>
    <div><strong><UiText text={state === "ready" ? "Delivery location ready" : "Set your delivery pin"}/></strong><span><UiText text={message || (state === "ready" ? "Your drop-off pin is shared only with the courier assigned to your order." : "A precise drop-off pin lets the courier verify delivery at the right address." )}/></span>{manage && pinCode && <span><UiText text="Delivery PIN code"/> {pinCode}</span>}</div>
    <button type="button" className="button button-small" onClick={savePin} disabled={state === "loading" || state === "saving"}><UiText text={state === "saving" ? "Waiting for GPS…" : state === "ready" ? "Update location" : "Use my location"}/></button>
  </aside>;
}

export function PlaceOrderButton({ menuId, quantity,mealName,serviceDate,onOrdered }: { menuId: string; quantity:number;onOrdered:()=>void;mealName?:string;serviceDate?:string }) {
  const router = useRouter();

  const [deliveryRetry,setDeliveryRetry]=useState(0);
  const [delivery,setDelivery]=useState<{available:boolean;message:string}|null>(null);
  useEffect(()=>{let active=true;const refresh=async()=>{try{const r=await fetch("/api/marketplace/delivery-availability?menuId="+encodeURIComponent(menuId),{cache:"no-store"});const d=await r.json();if(active)setDelivery(r.ok?d:{available:false,message:d.error||"Could not check delivery availability."});}catch{if(active)setDelivery({available:false,message:"Could not check delivery availability. Please refresh."});}};void refresh();const timer=setInterval(()=>{if(document.visibilityState==="visible")void refresh();},30000);return()=>{active=false;clearInterval(timer);};},[menuId,deliveryRetry]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  const [checkoutOpen,setCheckoutOpen]=useState(false);
  const checkoutDialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(checkoutOpen)checkoutDialog.current?.showModal();else checkoutDialog.current?.close();},[checkoutOpen]);
  const review = useCheckoutQuote(checkoutOpen?{ menuIds: [menuId], quantity }:null);

  async function placeOrder() {
    if (!review.quote || busy) return;
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      const response = await fetch("/api/marketplace/orders", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menuId, quantity, quoteId: review.quote.quoteId, couponCode: review.quote.couponCode }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not place this order.");
      setMessage(data.amountDue > 0 ? "Order " + data.orderNumber + " saved. ₹" + data.amountDue + " remains due; no payment was taken." : "Order " + data.orderNumber + " saved using wallet credit.");
      window.dispatchEvent(new Event("paustik-wallet-updated"));
      onOrdered();
      router.push("/customer/orders#order-history");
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
          <button type="button" className="button" disabled={busy||!delivery?.available||!review.quote} onClick={()=>void placeOrder()}><UiText text={busy?"Saving…":"Place order"}/></button>
        </div>
      </div>
    </dialog>
    <button type="button" className="button" onClick={()=>{setMessage("");setCheckoutOpen(true);}} disabled={busy}>
      <UiText text="Review order"/> →
    </button>
    {<p className="customer-order-message" role="status"><UiText text={delivery?.message??"Checking delivery partners…"}/></p>}
    {delivery&&!delivery.available&&<div className="delivery-empty-actions"><p><UiText text="Delivery is not confirmed yet. Check again or choose another menu time or kitchen."/></p><button type="button" className="plain-button" onClick={()=>setDeliveryRetry(n=>n+1)}><UiText text="Check delivery again"/></button><a className="text-link" href="/customer/dashboard#customer-discover"><UiText text="Explore kitchens"/> →</a></div>}
    {message && <p className={"customer-order-message " + (error ? "is-error" : "")}><UiText text={message}/></p>}
  </div>;
}

export { PilotCustomerWallet as CustomerWallet } from "@/components/pilot-customer-wallet";

export function FavoriteKitchenButton({ kitchenId, initiallySaved = false }: { kitchenId: string; initiallySaved?: boolean }) {
  const router = useRouter();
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
  return <div className="favorite-kitchen-action"><button type="button" aria-pressed={saved} onClick={toggle} disabled={busy}><UiText text={busy ? "Saving…" : saved ? "♥ Mother saved" : "♡ Save this mother"}/></button>{message && <small role="status"><UiText text={message}/></small>}</div>;
}

export function CancelOrderButton({ orderId, scheduledFor, orderStatus }: { orderId: string; scheduledFor: string; orderStatus: string }) {
  const {locale}=useUiLanguage();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const eligible = ["ORDER_PLACED", "CONFIRMED"].includes(orderStatus);
  if (!eligible) return null;
  const cutoffAt = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(new Date(scheduledFor).getTime() - 5 * 60 * 60 * 1000));
  async function cancelDay() {
    if (!window.confirm("Cancel this meal day? Eligible paid value will return to your Paustik wallet after a ₹5 processing fee.")) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/customer/orders/" + encodeURIComponent(orderId) + "/cancel", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not cancel this meal day.");
      setMessage(data.message);
      window.dispatchEvent(new Event("paustik-wallet-updated"));
      router.refresh();
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "Could not cancel this meal day."); }
    finally { setBusy(false); }
  }
  return <div className="customer-cancel-action"><small><UiText text={"Cancel by"}/>{" "}{cutoffAt}</small><button type="button" onClick={cancelDay} disabled={busy}><UiText text={busy ? "Cancelling…" : "Cancel this day"}/></button>{message && <small role="status"><UiText text={message}/></small>}</div>;
}

export { OrderTracking as CustomerDeliveryTracking } from "@/components/order-tracking";
