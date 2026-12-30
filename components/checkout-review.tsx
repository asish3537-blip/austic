"use client";
import {AutomaticDeliveryVouchers,UnquotedOffers,useOfferWords} from "./coupon-shelf";
import {UiText,useUiLanguage} from "@/components/ui-language";

import { useEffect, useState } from "react";
import { incomeMoney } from "@/lib/earnings-estimates";
import type {mealDeliveryDisplay} from "@/lib/meal-delivery-display";
import type {CheckoutOffer} from "@/lib/checkout-offers";
import {SavedDeliveryAddressPicker} from "./saved-delivery-address";

export type CheckoutSelection = { menuIds?: string[]; quantity: number; productRequestId?: string; group?: {kind:"meal"|"product";lines:{id:string;quantity:number}[];scheduledFor?:string}; };
export type CheckoutQuote = { deliveryValueSavingsPaise?:number; mealDeliveryDisplay?:ReturnType<typeof mealDeliveryDisplay>; fullPlan?:boolean; eligibleCredit?:number; scheduledFor?:string; paymentDeadlines?: string[]; availableCoins?:number; coinsUsed?:number; cod?:boolean; skipWallet?:boolean; totals?:number[]; walletReview?:boolean; charges?:{platform:number;gstAdded:number;demand:number}|null; offers?:CheckoutOffer[]; quoteId: string; addressId?:string; deliveryAddress?:string; expiresAt: string; subtotal: number; deliveryFee: number; discount: number; total: number; walletApplied: number; amountDue: number; couponCode: string; distanceKm: number; platformFees?:number[]; delivery?:number[]; feeRule?: {method?:string;included?:boolean;firstDeliveryFree?: boolean;groupedDeliveryPaise?:number}; selectionKey: string };

export function useCheckoutQuote(selection: CheckoutSelection | null, weekly = false, initialAddressId = "") {
  const [savingEmails,setSavingEmails] = useState(false);
  const [cod,setCod]=useState(false);
  const [useWallet, setUseWallet] = useState(!weekly);
  const [addressId,setAddressId] = useState(initialAddressId);
  const [code, setCode] = useState("");
  const [appliedCode, setAppliedCode] = useState("");
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<CheckoutQuote | null>(null);
  const [failure, setFailure] = useState<{ selectionKey: string; message: string; addressBlocked: boolean } | null>(null);
  const selectionKey = JSON.stringify({ ...selection,...(addressId&&!selection?.productRequestId?{addressId}:{}),cod, ...(!cod && !useWallet ? {skipWallet:true} : {}), couponCode: appliedCode });
  const enabled = selection !== null;
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    async function refresh() {
      try {
        const encoded=JSON.parse(selectionKey);
        const response = await fetch(encoded.group?"/api/checkout/group":"/api/checkout/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: encoded.group?JSON.stringify({...encoded.group,addressId:encoded.addressId,cod:false,skipWallet:encoded.skipWallet,couponCode:encoded.couponCode}):selectionKey, signal: controller.signal });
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
  return { savingEmails,setSavingEmails,quote,cod,setCod,weekly,useWallet,setUseWallet,addressId,setAddressId, product:Boolean(selection?.productRequestId), grouped:Boolean(selection?.group), error: currentFailure?.message ?? "", addressBlocked: currentFailure?.addressBlocked ?? false, code, setCode, retry:()=>{setResult(null);setFailure(null);setRevision(n=>n+1);}, useOffer:(value:string)=>{setCode(value==="PAUSTIK:COINS"?"":value);setAppliedCode(value);setRevision(n=>n+1);}, apply: () => { setAppliedCode(code.trim().toUpperCase()); setRevision(n => n + 1); }, clear: () => { setCode(""); setAppliedCode(""); setRevision(n => n + 1); } };
}

export function AvailableCheckoutOffers({quote,onUse}:{quote:CheckoutQuote;onUse:(code:string)=>void}){
 const {locale}=useUiLanguage();
 const [search,find]=useState("");
 const [copied,setCopied]=useState("");
 const [checked,check]=useState("");
 const reason=(o:CheckoutOffer)=>{
   switch(o.reason){
     case "used":return w("Already used","पहले इस्तेमाल हो चुका है","ପୂର୍ବରୁ ବ୍ୟବହାର ହୋଇଛି");
     case "limit":return w("Offer limit reached","ऑफ़र की सीमा पूरी","ଅଫର ସୀମା ଶେଷ");
     case "first":return w("First order only","केवल पहला ऑर्डर","କେବଳ ପ୍ରଥମ ଅର୍ଡର");
     case "minimum":return w("Minimum food spend","न्यूनतम भोजन राशि","ସର୍ବନିମ୍ନ ଖାଦ୍ୟ ମୂଲ୍ୟ")+" "+incomeMoney(o.minimumSpend);
     case "stage":return w("Only for order","केवल ऑर्डर","କେବଳ ଅର୍ଡର")+" #"+o.stage;
     default:return w("No eligible delivery fee","योग्य डिलीवरी शुल्क नहीं है","ଯୋଗ୍ୟ ଡେଲିଭରି ଶୁଳ୍କ ନାହିଁ");
   }
 };const w=useOfferWords();
 const shown=quote.offers?.filter(o=>o.code.toLowerCase().includes(search.trim().toLowerCase()));
 return <div className="checkout-offers"><h3><UiText text="Available coupons & vouchers"/></h3><label>{w("Search coupons","कूपन खोजें","କୁପନ ଖୋଜନ୍ତୁ")}<input type="search" value={search} onChange={e=>find(e.target.value)} placeholder={w("Coupon code","कूपन कोड","କୁପନ କୋଡ୍")}/></label>{quote.feeRule?.method==="STRAIGHT_LINE_DISTANCE"&&!quote.feeRule?.included&&quote.deliveryFee===0&&!quote.feeRule?.firstDeliveryFree&&quote.subtotal>=200&&<strong>{w("Free delivery · ₹200 or more per delivery","₹200 या अधिक पर मुफ़्त डिलीवरी","₹200 କିମ୍ବା ଅଧିକ ପାଇଁ ମାଗଣା ଡେଲିଭରି")}</strong>}{quote.feeRule?.method==="KITCHEN_FLAT_V1"&&quote.deliveryFee===0&&<strong>{w("Free kitchen delivery","रसोई की मुफ्त डिलीवरी","ରୋଷେଇଘରର ମାଗଣା ଡେଲିଭରି")}</strong>}{quote.feeRule?.included&&<strong>{w("Delivery included in menu prices","मेन्यू मूल्य में डिलीवरी शामिल है","ମେନୁ ମୂଲ୍ୟରେ ଡେଲିଭରି ସାମିଲ ଅଛି")}</strong>}{quote.feeRule?.firstDeliveryFree&&<p className="checkout-offer-benefit"><UiText text="First delivery free · automatically applied"/></p>}{!shown?.length?<p><UiText text="No additional coupons available for this checkout."/></p>:<ul>{shown.map(o=><li key={o.code}><div><strong>{o.code}</strong> <button type="button" className="plain-button" onClick={async()=>{try{await navigator.clipboard.writeText(o.code);setCopied(o.code)}catch{setCopied("!"+o.code)}}}>{copied===o.code?w("Copied","कॉपी हुआ","କପି ହେଲା"):w("Copy","कॉपी","କପି")}</button>{copied==="!"+o.code&&<input readOnly value={o.code} onFocus={e=>e.currentTarget.select()}/>}<p>{o.percent?o.percent+w("% off delivery","% डिलीवरी छूट","% ଡେଲିଭରି ଛାଡ଼"):o.kind==="PERCENT"?<UiText text="{percent}% off food · up to {cap}" values={{percent:o.value,cap:incomeMoney(o.maximumDiscount)}}/>:o.kind==="DELIVERY"?<UiText text="Delivery discount · up to {cap}" values={{cap:incomeMoney(Math.min(o.value,o.maximumDiscount))}}/>:<UiText text="{amount} off food" values={{amount:incomeMoney(Math.min(o.value,o.maximumDiscount))}}/>}</p><small><UiText text="Minimum food spend {amount}" values={{amount:incomeMoney(o.minimumSpend)}}/> · <UiText text="Valid until {date}" values={{date:new Intl.DateTimeFormat(locale,{timeZone:"Asia/Kolkata",dateStyle:"medium"}).format(new Date(o.endsAt))}}/>{o.firstOrderOnly&&<> · <UiText text="First order only"/></>}</small><p>{o.eligible?<UiText text="Save {amount} on this checkout" values={{amount:incomeMoney(o.saving)}}/>:<span role="status">{checked===o.code?w("Not eligible · ","पात्र नहीं · ","ଯୋଗ୍ୟ ନୁହେଁ · "):""}{reason(o)}</span>}</p></div><button type="button" className="button button-quiet" disabled={quote.couponCode===o.code} onClick={()=>o.eligible?onUse(o.code):check(o.code)}><UiText text={quote.couponCode===o.code?"Applied":"Use coupon"}/></button></li>)}</ul>}<small><UiText text="One coupon per checkout. Eligibility and savings are checked again when you confirm."/></small><details><summary><UiText text="Payment method & offers"/></summary><p><UiText text={quote.cod?"Pay on delivery (UPI)":quote.skipWallet?"Remaining payable":quote.walletReview?"Balance due":quote.amountDue===0?"Wallet credit covers this checkout. No external payment is due.":"Wallet credit is applied first. Choose your payment method on the secure payment screen."}/></p><p><UiText text="No payment-method cashback is confirmed in this quote. Any bank or provider offer must be shown with its eligible method and terms before you pay."/></p></details></div>;
}

export function CheckoutReview({ review, foodSubtotal, compact=false }: { review: ReturnType<typeof useCheckoutQuote>; foodSubtotal?: number; compact?:boolean }) {
  const {t}=useUiLanguage();
  const q = review.quote;
  const words=useOfferWords();
  const bill = q && <CheckoutBill quote={q} weekly={review.weekly}/>;
  return <section className="checkout-review" aria-label={words("Review your payment", "अपने भुगतान की समीक्षा करें", "ଆପଣଙ୍କ ଦେୟ ଯାଞ୍ଚ କରନ୍ତୁ")}>
    {(review.weekly || compact) && (bill || (foodSubtotal !== undefined && <dl className="kitchen-plan-totals">
      <div><dt><UiText text="Food subtotal"/></dt><dd>{incomeMoney(foodSubtotal)}</dd></div>
    </dl>))}
    {!review.product && <SavedDeliveryAddressPicker value={review.quote?.addressId??review.addressId} onChange={id=>{review.setAddressId(id);review.retry();}} showAddressSummary={compact} allowPinCorrection onPinBusy={review.setSavingEmails}/>}
    {q?.deliveryAddress && <p className="checkout-quoted-address">{review.weekly ? null : <><UiText text="Deliver to"/> · </>}{q.deliveryAddress}</p>}
    {review.product&&<div role="group" aria-label={words("Payment method","भुगतान का तरीका","ଦେୟ ପଦ୍ଧତି")} style={{display:"flex",gap:8,flexWrap:"wrap",marginBlock:12}}>
      {(review.product ? [false,true] : [false]).map(cash=><button key={String(cash)} type="button" aria-pressed={review.cod===cash}
        className={review.cod===cash?"button":"button button-light"} style={{flex:"1 1 135px",minHeight:44}}
        onClick={()=>review.setCod(cash)}>{cash?<UiText text="Pay on delivery (UPI)"/>:review.weekly?words("Online payment","ऑनलाइन भुगतान","ଅନଲାଇନ୍ ଦେୟ"):words("Wallet / online","वॉलेट / ऑनलाइन","ୱାଲେଟ୍ / ଅନଲାଇନ୍")}</button>)}
    </div>}
    {!review.product && <p>{(review.grouped?<UiText text="Pay once to confirm all selected items."/>:review.weekly?<UiText text="Reserve your meal days now. Cooking will begin only after payment is confirmed."/>:words("Pay in advance to confirm your meals.","भोजन की पुष्टि के लिए पहले भुगतान करें।","ଭୋଜନ ନିଶ୍ଚିତ କରିବାକୁ ଆଗୁଆ ଦେୟ ଦିଅନ୍ତୁ।"))}</p>}
    {!!q?.deliveryValueSavingsPaise&&<p role="status">{words("Delivery savings applied","डिलीवरी बचत लागू","ଡେଲିଭରି ସଞ୍ଚୟ ଲାଗୁ")} · <strong>{incomeMoney(q.deliveryValueSavingsPaise/100)}</strong></p>}
    {q && !q.fullPlan && !q.cod && q.eligibleCredit!==undefined && <p aria-live="polite">{words("Eligible Paustik Pay credit","उपलब्ध पौष्टिक पे क्रेडिट","ଉପଲବ୍ଧ ପୌଷ୍ଟିକ ପେ କ୍ରେଡିଟ୍")} · <strong>{incomeMoney(q.eligibleCredit)}</strong></p>}
    {!q?.fullPlan && !review.cod && <label className="weekly-wallet-choice" style={{display:"flex",minHeight:44,gap:8,alignItems:"center"}}>
      <input type="checkbox" checked={review.useWallet} onChange={event => review.setUseWallet(event.target.checked)}/>
      <span>{words("Use available Paustik Pay credit", "उपलब्ध पौष्टिक पे क्रेडिट इस्तेमाल करें", "ଉପଲବ୍ଧ ପୌଷ୍ଟିକ ପେ କ୍ରେଡିଟ୍ ବ୍ୟବହାର କରନ୍ତୁ")}</span>
    </label>}
    {q && !q.cod && review.useWallet && !q.walletReview && q.walletApplied === 0 && <p role="status">
      {words("No eligible Paustik Pay credit is available.", "पौष्टिक पे में इस्तेमाल करने के लिए कोई क्रेडिट नहीं है।", "ବ୍ୟବହାର ପାଇଁ ପୌଷ୍ଟିକ ପେ କ୍ରେଡିଟ୍ ଉପଲବ୍ଧ ନାହିଁ।")}
    </p>}
    {q?.cod && q.amountDue>0 && <p role="status">{words("Pay Paustik securely by UPI at each delivery.","हर डिलीवरी पर पौष्टिक को UPI से सुरक्षित भुगतान करें।","ପ୍ରତି ଡେଲିଭରିରେ ପୌଷ୍ଟିକକୁ UPI ରେ ସୁରକ୍ଷିତ ଦେୟ ଦିଅନ୍ତୁ।")} <strong>{incomeMoney(q.amountDue)}</strong>{q.totals && q.totals.length>1 && <span style={{display:"block"}}>{words("Per delivery","प्रति डिलीवरी","ପ୍ରତି ଡେଲିଭରି")} · {q.totals.map(incomeMoney).join(" / ")}</span>}</p>}
    {q?.walletReview && <p role="status">{words("Pay the full amount with Razorpay from Orders. Your wallet is under review. Cancellation credits go to that wallet and require review before use.","ऑर्डर में Razorpay से पूरी राशि चुकाएँ। वॉलेट की समीक्षा जारी है। रद्द करने पर क्रेडिट इसी वॉलेट में आएगा और समीक्षा के बाद ही इस्तेमाल होगा।","ଅର୍ଡରରେ ରେଜରପେ ଦ୍ୱାରା ପୂରା ରାଶି ଦିଅନ୍ତୁ। ୱାଲେଟ୍ ଯାଞ୍ଚ ଚାଲିଛି। ବାତିଲ ହେଲେ ଟଙ୍କା ଏହି ୱାଲେଟ୍‌କୁ ଫେରିବ ଓ ଯାଞ୍ଚ ପରେ ବ୍ୟବହାର କରିପାରିବେ।")}</p>}
    {q&&<details className="checkout-help"><summary><UiText text="Order details"/></summary>
    {q && <small><UiText text="You can allow calls for this order in Order notes."/></small>}
    {q && !review.weekly && <p>{words("Track pickup and drop-off in your Paustik orders.","अपने पौष्टिक ऑर्डर में पिकअप और डिलीवरी ट्रैक करें।","ଆପଣଙ୍କ ପୌଷ୍ଟିକ ଅର୍ଡରରେ ପିକଅପ୍ ଓ ଡେଲିଭରି ଟ୍ରାକ୍ କରନ୍ତୁ।")}</p>}
    </details>}
    {q&&<div className="coin-choice"><div><strong>Paustik Coins · {q.availableCoins}</strong>
    <small>{q.coinsUsed?words("Applied to delivery","डिलीवरी पर लागू","ଡେଲିଭରିରେ ଲାଗିଛି")+" −"+incomeMoney(q.discount):!q.deliveryFee?words("No separate delivery fee","अलग डिलीवरी शुल्क नहीं है","ଅଲଗା ଡେଲିଭରି ଶୁଳ୍କ ନାହିଁ"):words("Use instead of a coupon","कूपन की जगह इस्तेमाल करें","କୁପନ ବଦଳରେ ବ୍ୟବହାର କରନ୍ତୁ")}</small></div>
    {q.coinsUsed?<button type="button" className="text-link" onClick={review.clear}>{words("Remove","हटाएँ","ହଟାନ୍ତୁ")}</button>:!!q.availableCoins&&q.deliveryFee>0&&<button type="button" className="button button-small" onClick={()=>review.useOffer("PAUSTIK:COINS")}>{words("Use","लगाएँ","ବ୍ୟବହାର କରନ୍ତୁ")} {incomeMoney(Math.min(q.deliveryFee,q.availableCoins/100))}</button>}</div>}
    <details className="checkout-bill-details voucher-drawer" style={{background:"transparent",boxShadow:"none",paddingBlock:6}}>
      <summary style={{minHeight:44,lineHeight:1.5,paddingBlock:10}}><UiText text="Coupon or voucher"/>{q?.couponCode&&!q.coinsUsed&&<strong role="status"> · {q.couponCode} · <UiText text="Applied"/> −{incomeMoney(q.discount)}</strong>}</summary>


        <div className="coupon-entry">
          <label><UiText text="Coupon or voucher" />
            <input aria-label={t("Coupon or voucher")} value={review.code} maxLength={40} onChange={e => review.setCode(e.target.value)} placeholder={t("Enter code")} autoCapitalize="characters" />
          </label>
          <button className="button button-quiet" type="button" onClick={review.apply} disabled={!review.code.trim()||(!q&&!review.error)||q?.couponCode===review.code.trim().toUpperCase()}><UiText text="Apply" /></button>
          {(review.code||q?.couponCode||review.error) && <button type="button" className="plain-button" onClick={review.clear}><UiText text="Remove" /></button>}
        </div>
      <AutomaticDeliveryVouchers/>
      {q?<AvailableCheckoutOffers quote={q} onUse={review.useOffer}/>:review.error?<UnquotedOffers/>:null}
    </details>
    {q && review.weekly && !q.cod && q.amountDue > 0 && <p className="checkout-handoff">{words("Pay from Orders by the listed deadline to keep each meal reservation.", "हर भोजन का आरक्षण बनाए रखने के लिए दिखाई गई समय-सीमा से पहले ऑर्डर से भुगतान करें।", "ପ୍ରତ୍ୟେକ ଭୋଜନର ବୁକିଂ ରଖିବାକୁ ଦର୍ଶାଯାଇଥିବା ସମୟ ପୂର୍ବରୁ ଅର୍ଡରରୁ ଦେୟ ଦିଅନ୍ତୁ।")}</p>}
    {q && review.weekly && !q.cod && q.amountDue === 0 && <p role="status">{words("Your wallet covers the full plan. No payment is due at delivery.", "आपका वॉलेट पूरी योजना का भुगतान करेगा। डिलीवरी पर कोई भुगतान देय नहीं है।", "ଆପଣଙ୍କ ୱାଲେଟ୍ ପୂରା ପ୍ଲାନ୍‌ର ଦେୟ ଦେବ। ଡେଲିଭରି ବେଳେ କୌଣସି ଦେୟ ନାହିଁ।")}</p>}
    {q&&!review.weekly&&!q.cod&&!q.walletReview&&q.amountDue>0&&!q.selectionKey.includes('"productRequestId"')&&<p className="checkout-handoff">{words("After placing your order, pay the remaining amount securely. You can resume payment in Orders.","ऑर्डर देने के बाद बाकी राशि सुरक्षित रूप से चुकाएँ। ऑर्डर से भुगतान फिर शुरू कर सकते हैं।","ଅର୍ଡର ପରେ ବାକି ରାଶି ସୁରକ୍ଷିତ ଭାବେ ପୈଠ କରନ୍ତୁ। ଅର୍ଡରରୁ ପୁଣି ପେମେଣ୍ଟ କରିପାରିବେ।")}</p>}
    {!review.weekly && !compact && bill}
    {q && <button type="button" className="button button-quiet" onClick={review.retry}>{words("Refresh bill total","बिल फिर से देखें","ବିଲ୍ ପୁଣି ଯାଞ୍ଚ କରନ୍ତୁ")}</button>}
    {review.error && <p className="checkout-review-error" role="alert"><UiText text={review.error} /> {review.error.includes("pilot test credit") ?
      <a className="text-link" href="/help"><UiText text="Help & support"/> →</a> : review.addressBlocked ?
      <a className="text-link" href="/account/settings#delivery-address"><UiText text="Edit delivery address"/> →</a> :
      <button type="button" className="plain-button" onClick={review.retry}><UiText text="Retry" /></button>}</p>}
    {!q && !review.error && <p role="status"><UiText text="Calculating your delivery and total…" /></p>}
  </section>;
}

function CheckoutBill({ quote: q, weekly }: { quote: CheckoutQuote; weekly: boolean }) {
  const words = useOfferWords();
  return <section className="bill-lines">
    <h3><UiText text="Bill details"/></h3>
    <dl>
      <div><dt><UiText text="Food subtotal"/></dt><dd>{incomeMoney(q.subtotal).replace(/\.00$/,"")}</dd></div>
      <div><dt>{words("Delivery fee","डिलीवरी शुल्क","ଡେଲିଭରି ଶୁଳ୍କ")}</dt><dd>{incomeMoney(q.deliveryFee)}</dd></div>
      {q.charges && <>
        <div><dt><UiText text="Platform fee"/></dt><dd>{incomeMoney(q.charges.platform)}</dd></div>
        {q.charges.gstAdded>0&&<div><dt><UiText text="GST added separately"/></dt><dd>{incomeMoney(q.charges.gstAdded)}</dd></div>}
        {q.charges.demand>0&&<div><dt><UiText text="High-demand surcharge"/></dt><dd>{incomeMoney(q.charges.demand)}</dd></div>}
      </>}
      {q.discount > 0 && <div className="checkout-saving">
        <dt>{q.coinsUsed?"Paustik Coins":<><UiText text="Coupon" /> {q.couponCode}</>}</dt><dd>−{incomeMoney(q.discount)}</dd>
      </div>}
      <div className="checkout-order-total"><dt>{weekly ? words("Subscription total", "सदस्यता का कुल मूल्य", "ସଦସ୍ୟତାର ମୋଟ ମୂଲ୍ୟ") : <UiText text="Order total"/>}</dt><dd>{incomeMoney(q.total)}</dd></div>
      {(!weekly || q.walletApplied > 0) && <div><dt><UiText text="Paustik Pay"/> · <UiText text="Wallet credit" /></dt><dd>−{incomeMoney(q.walletApplied)}</dd></div>}
      {<div className="checkout-payable"><dt>{!q.cod && "Razorpay · "}<UiText text={q.cod?"Pay on delivery (UPI)":"Remaining payable"} /></dt><dd>{incomeMoney(q.amountDue)}</dd></div>}
    </dl>
    <details className="checkout-help"><summary>{words("How fees are calculated","शुल्क की गणना","ଶୁଳ୍କ ହିସାବ")}</summary>
    {!!q.feeRule?.groupedDeliveryPaise&&<small style={{display:"block"}}>{words("One delivery · grouped fee included","एक डिलीवरी · समूह शुल्क शामिल","ଗୋଟିଏ ଡେଲିଭରି · ଗ୍ରୁପ୍ ଶୁଳ୍କ ଅନ୍ତର୍ଭୁକ୍ତ")} · {incomeMoney(q.feeRule.groupedDeliveryPaise/100)}</small>}
    {q.feeRule?.method==="KITCHEN_FLAT_V1"&&<small style={{display:"block"}}>{words("Delivery fee set by this kitchen. Your confirmed price does not increase if a different rider delivers.","इस रसोई ने डिलीवरी शुल्क तय किया है। राइडर बदलने पर पुष्टि की गई कीमत नहीं बढ़ेगी।","ଏହି ରୋଷେଇଘର ଡେଲିଭରି ଶୁଳ୍କ ସ୍ଥିର କରିଛି। ରାଇଡର ବଦଳିଲେ ନିଶ୍ଚିତ ମୂଲ୍ୟ ବଢ଼ିବ ନାହିଁ।")}</small>}
    {(q.feeRule?.method==="SHARED_5KM_V1"||q.feeRule?.method==="MEAL_DISTANCE_BANDS_V2")&&<small style={{display:"block"}}><strong>{words("Standard Paustik delivery","सामान्य पौष्टिक डिलीवरी","ସାଧାରଣ ପୌଷ୍ଟିକ ଡେଲିଭରି")} · ~{q.distanceKm.toFixed(0)} km</strong>{" · "}{words("Delivery is calculated using your saved address.","डिलीवरी शुल्क आपके सहेजे गए पते के आधार पर तय होता है।","ଆପଣଙ୍କ ସଞ୍ଚିତ ଠିକଣା ଅନୁସାରେ ଡେଲିଭରି ଶୁଳ୍କ ଗଣନା କରାଯାଏ।")}</small>}
    {!weekly && <small style={{display:"block",marginTop:8}}><UiText text="Quote valid for 15 minutes. Delivery uses the distance between saved pins. Wallet credit is checked again when you confirm." /></small>}
    </details>
  </section>;
}

