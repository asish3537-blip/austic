"use client";
import {UnquotedOffers,useOfferWords} from "./coupon-shelf";
import {UiText,useUiLanguage} from "@/components/ui-language";

import { useEffect, useState } from "react";
import { incomeMoney } from "@/lib/earnings-estimates";
import type {CheckoutOffer} from "@/lib/checkout-offers";

export type CheckoutSelection = { menuIds?: string[]; quantity: number; productRequestId?: string };
export type CheckoutQuote = { walletReview?:boolean; charges?:{platform:number;gstAdded:number;demand:number}|null; offers?:CheckoutOffer[]; quoteId: string; expiresAt: string; subtotal: number; deliveryFee: number; discount: number; total: number; walletApplied: number; amountDue: number; couponCode: string; distanceKm: number; feeRule?: {firstDeliveryFree?: boolean}; selectionKey: string };

export function useCheckoutQuote(selection: CheckoutSelection | null) {
  const [code, setCode] = useState("");
  const [appliedCode, setAppliedCode] = useState("");
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<CheckoutQuote | null>(null);
  const [failure, setFailure] = useState<{ selectionKey: string; message: string; addressBlocked: boolean } | null>(null);
  const selectionKey = JSON.stringify({ ...selection, couponCode: appliedCode });
  const enabled = selection !== null;
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch("/api/checkout/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: selectionKey, signal: controller.signal });
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok) {
          setResult(null);
          setFailure({ selectionKey, message: data.error || "Your total could not load.", addressBlocked: data.code === "DELIVERY_ADDRESS_UNAVAILABLE" });
          return;
        }
        setResult({ ...data, selectionKey });
        setFailure(null);
      } catch (cause) {
        if (!controller.signal.aborted) { setResult(null); setFailure({ selectionKey, message: cause instanceof Error ? cause.message : "Your total could not load.", addressBlocked: false }); }
      }
    }
    const first = setTimeout(()=>void refresh(),0);
    const onVisibility = () => { if(document.visibilityState === "visible")void refresh(); else setResult(null); };
    document.addEventListener("visibilitychange",onVisibility);
    const timer = setInterval(() => { void refresh(); }, 14 * 60_000);
    return () => { controller.abort(); clearTimeout(first); clearInterval(timer); document.removeEventListener("visibilitychange",onVisibility); };
  }, [selectionKey, enabled, revision]);
  const quote = enabled && result?.selectionKey === selectionKey ? result : null;
  const currentFailure = enabled && failure?.selectionKey === selectionKey ? failure : null;
  return { quote, error: currentFailure?.message ?? "", addressBlocked: currentFailure?.addressBlocked ?? false, code, setCode, useOffer:(value:string)=>{setCode(value);setAppliedCode(value);setRevision(n=>n+1);}, apply: () => { setAppliedCode(code.trim().toUpperCase()); setRevision(n => n + 1); }, clear: () => { setCode(""); setAppliedCode(""); setRevision(n => n + 1); } };
}

export function AvailableCheckoutOffers({quote,onUse}:{quote:CheckoutQuote;onUse:(code:string)=>void}){
 const {locale}=useUiLanguage();
 return <div className="checkout-offers"><h3><UiText text="Available coupons & vouchers"/></h3>{quote.feeRule?.firstDeliveryFree&&<p className="checkout-offer-benefit"><UiText text="First delivery free · automatically applied"/></p>}{!quote.offers?.length?<p><UiText text="No additional coupons available for this checkout."/></p>:<ul>{quote.offers.map(o=><li key={o.code}><div><strong>{o.code}</strong><p>{o.kind==="PERCENT"?<UiText text="{percent}% off food · up to {cap}" values={{percent:o.value,cap:incomeMoney(o.maximumDiscount)}}/>:o.kind==="DELIVERY"?<UiText text="Delivery discount · up to {cap}" values={{cap:incomeMoney(Math.min(o.value,o.maximumDiscount))}}/>:<UiText text="{amount} off food" values={{amount:incomeMoney(Math.min(o.value,o.maximumDiscount))}}/>}</p><small><UiText text="Minimum food spend {amount}" values={{amount:incomeMoney(o.minimumSpend)}}/> · <UiText text="Valid until {date}" values={{date:new Intl.DateTimeFormat(locale,{timeZone:"Asia/Kolkata",dateStyle:"medium"}).format(new Date(o.endsAt))}}/>{o.firstOrderOnly&&<> · <UiText text="First order only"/></>}</small><p>{o.eligible?<UiText text="Save {amount} on this checkout" values={{amount:incomeMoney(o.saving)}}/>:<UiText text="Not eligible for this total or delivery charge"/>}</p></div><button type="button" className="button button-quiet" disabled={!o.eligible||quote.couponCode===o.code} onClick={()=>onUse(o.code)}><UiText text={quote.couponCode===o.code?"Applied":"Use coupon"}/></button></li>)}</ul>}<small><UiText text="One coupon per checkout. Eligibility and savings are checked again when you confirm."/></small><h3><UiText text="Payment method & offers"/></h3><p><UiText text={quote.walletReview?"Balance due":quote.amountDue===0?"Wallet credit covers this checkout. No external payment is due.":"Wallet credit is applied first. Choose your payment method on the secure payment screen."}/></p><p><UiText text="No payment-method cashback is confirmed in this quote. Any bank or provider offer must be shown with its eligible method and terms before you pay."/></p></div>;
}

export function CheckoutReview({ review }: { review: ReturnType<typeof useCheckoutQuote> }) {
  const {t}=useUiLanguage();
  const q = review.quote;
  const words=useOfferWords();
  return <section className="checkout-review" aria-label="Review your payment">
    {q?.walletReview && <p role="status">{words("Pay the full amount with Razorpay from Orders. Your wallet is under review. Cancellation credits go to that wallet and require review before use.","ऑर्डर में Razorpay से पूरी राशि चुकाएँ। वॉलेट की समीक्षा जारी है। रद्द करने पर क्रेडिट इसी वॉलेट में आएगा और समीक्षा के बाद ही इस्तेमाल होगा।","ଅର୍ଡରରେ ରେଜରପେ ଦ୍ୱାରା ପୂରା ରାଶି ଦିଅନ୍ତୁ। ୱାଲେଟ୍ ଯାଞ୍ଚ ଚାଲିଛି। ବାତିଲ ହେଲେ ଟଙ୍କା ଏହି ୱାଲେଟ୍‌କୁ ଫେରିବ ଓ ଯାଞ୍ଚ ପରେ ବ୍ୟବହାର କରିପାରିବେ।")}</p>}
    {q && <small><UiText text="The kitchen and assigned rider can call your delivery number during this order."/> <a className="text-link" href="/account/settings#delivery-address"><UiText text="Edit delivery address"/> →</a></small>}
    {q && <p><UiText text="ASAP riders handle delivery. Track pickup and drop-off in your Paustik orders."/></p>}
    <details className="checkout-bill-details voucher-drawer">
      <summary><UiText text="Available coupons & vouchers"/>{q?.couponCode?<strong>{q.couponCode}</strong>:!!q?.offers?.length&&<b>{q.offers.length}</b>}</summary>
      {q?<AvailableCheckoutOffers quote={q} onUse={review.useOffer}/>:review.error?<UnquotedOffers/>:null}
        <div className="coupon-entry">
          <label><UiText text="Coupon or voucher" />
            <input aria-label={t("Coupon or voucher")} value={review.code} maxLength={40} onChange={e => review.setCode(e.target.value)} placeholder={t("Enter code")} autoCapitalize="characters" />
          </label>
          <button className="button button-quiet" type="button" onClick={review.apply} disabled={!review.code.trim()}><UiText text="Apply" /></button>
          {review.code && <button type="button" className="plain-button" onClick={review.clear}><UiText text="Remove" /></button>}
        </div>
    </details>
    {q&&!q.walletReview&&q.amountDue>0&&!q.selectionKey.includes('"productRequestId"')&&<p className="checkout-handoff">{words("After placing your order, select Pay securely in Orders to open Razorpay for the remaining amount.","ऑर्डर देने के बाद Razorpay के लिए ऑर्डर में सुरक्षित भुगतान चुनें।","ଅର୍ଡର ପରେ ଅବଶିଷ୍ଟ ରାଶି ପାଇଁ ଅର୍ଡରରୁ ସୁରକ୍ଷିତ ପେମେଣ୍ଟ ବାଛନ୍ତୁ।")}</p>}
    {q && <section className="bill-lines">
          <h3><UiText text="Bill details"/></h3>
          <dl>
            <div><dt><UiText text="Food subtotal" /></dt><dd>{incomeMoney(q.subtotal)}</dd></div>
            <div>
              <dt>{q.feeRule?.firstDeliveryFree && q.deliveryFee===0 ? <UiText text="ASAP Delivery · first delivery free" /> : <UiText text="ASAP Delivery · {distance} km estimate" values={{ distance: q.distanceKm.toFixed(1) }} />}</dt>
              <dd>{incomeMoney(q.deliveryFee)}</dd>
            </div>
            {q.charges && <>
              <div><dt><UiText text="Platform fee"/></dt><dd>{incomeMoney(q.charges.platform)}</dd></div>
              <div><dt><UiText text="GST added separately"/></dt><dd>{incomeMoney(q.charges.gstAdded)}</dd></div>
              <div><dt><UiText text="High-demand surcharge"/></dt><dd>{incomeMoney(q.charges.demand)}</dd></div>
            </>}
            {q.discount > 0 && <div className="checkout-saving">
              <dt><UiText text="Coupon" /> {q.couponCode}</dt><dd>−{incomeMoney(q.discount)}</dd>
            </div>}
            <div><dt><UiText text="Order total" /></dt><dd>{incomeMoney(q.total)}</dd></div>
            <div><dt><UiText text="Paustik Pay"/> · <UiText text="Wallet credit" /></dt><dd>−{incomeMoney(q.walletApplied)}</dd></div>
            <div className="checkout-payable"><dt><UiText text="Remaining payable" /></dt><dd>{incomeMoney(q.amountDue)}</dd></div>
          </dl>
          <small><UiText text="Quote valid for 15 minutes. Delivery uses the distance between saved pins. Wallet credit is checked again when you confirm." /></small>

    </section>}
    {review.error && <p className="checkout-review-error" role="alert"><UiText text={review.error} /> {review.error.includes("pilot test credit") ?
      <a className="text-link" href="/help"><UiText text="Help & support"/> →</a> : review.addressBlocked ?
      <a className="text-link" href="/account/settings#delivery-address"><UiText text="Edit delivery address"/> →</a> :
      <button type="button" className="plain-button" onClick={review.apply}><UiText text="Retry" /></button>}</p>}
    {!q && !review.error && <p role="status"><UiText text="Calculating your delivery and total…" /></p>}
  </section>;
}
