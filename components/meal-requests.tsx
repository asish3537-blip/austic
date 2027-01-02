"use client";
import {useState,useRef,useEffect,useCallback} from "react";
import {SlideAction} from "./slide-action";
import {OrderSwipe} from "./order-swipe";
import {cartReviewAction} from "@/lib/cart-review-action";
import {ActionRequestQueue} from "./action-request-queue";
import {useIncomingRefresh} from "./delivery-chime";
import {useBookingMode,usePaymentLaunch} from "./meal-booking-mode";
import {useCustomerCart} from "./customer-cart-provider";
import {useUiLanguage} from "./ui-language";
import {SavedDeliveryAddressPicker} from "./saved-delivery-address";
import {planDraftKey} from "@/lib/customer-plan-draft";
import {lineKey} from "@/lib/customer-cart";
import {groupKitchenTrips} from "@/lib/kitchen-trip-display";
import type {CheckoutOffer} from "@/lib/checkout-offers";
import "./meal-requests.css";
import {PAY_LATER_TRIP_FEE_PAISE} from "@/lib/pay-later";

type Trip={kitchen:string;slot:string;meals:string[];items?:{name:string;kind:string;quantity:number;unitPaise:number;linePaise:number}[];food:number;delivery:number;fee?:number;discount?:number;due:number};
type Bill={trips:Trip[];food:number;delivery:number;platform:number;discount:number;extra:number;wallet:number;total?:number;due:number;mode:string};
type BookingLine={id:string;kind?:"meal"|"product";quantity:number;plan:boolean;scheduledFor?:string};
type BookingSelection={serviceWallet?:true;lines:BookingLine[];mode:string;wallet:boolean;coupon:string;addressId?:string};
type RequestRow={id:string;createdAt:string;summary:Bill;status:string;accepted:boolean;expiresAt:string;lines?:BookingLine[]};
const money=(n:number)=>"₹"+(n/100).toFixed(2);
const path="/api/meal-bookings";
export function MealRequests({kitchen=false,popupOnly=false}:{kitchen?:boolean;popupOnly?:boolean}){
 const enabled=useBookingMode();
 return enabled?<RequestPanel kitchen={kitchen} popupOnly={popupOnly}/>:null;
}
function RequestPanel({kitchen,popupOnly}:{kitchen:boolean;popupOnly:boolean}){
 const launch=usePaymentLaunch();
 const cart=useCustomerCart(),{t,locale,language}=useUiLanguage();
 const w=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 const [rows,setRows]=useState<RequestRow[]>([]),[error,setError]=useState(""),[message,setMessage]=useState("");
 const [address,setAddress]=useState(""),[wallet,setWallet]=useState(false),[coupon,setCoupon]=useState(""),[couponDraft,setCouponDraft]=useState(""),[couponHint,setCouponHint]=useState("");
 const [orderCredit,setOrderCredit]=useState(false),[serviceWallet,setServiceWallet]=useState(false);
 const [mode,setMode]=useState("prepaid"),[skip,setSkip]=useState<string[]>([]);
 const [planPayLater,setPlanPayLater]=useState(false);
 const [busy,setBusy]=useState(false),lock=useRef(false);
 const [review,setReview]=useState<{key:string;id:string;address:string;revision:string;summary:Bill;selection:BookingSelection;offers:CheckoutOffer[]}|null>(null);
 const generation=useRef(0);
 const refresh=useCallback(async()=>{
  const n=++generation.current;
  try{const response=await fetch(path,{cache:"no-store"});if(!response.ok)throw Error();
   const data=await response.json();if(generation.current===n){setRows(data.requests??[]);setOrderCredit(data.orderCredit===true);setPlanPayLater(data.planPayLater===true);}
  }catch{if(generation.current===n)setError("Could not load requests. Refresh to retry.");}
 },[]);
 useEffect(()=>{const update=()=>{if(!document.hidden)void refresh();};update();
  window.addEventListener("paustik-notifications-changed",update);window.addEventListener("focus",update);
  document.addEventListener("visibilitychange",update);
  return ()=>{generation.current++;window.removeEventListener("focus",update);window.removeEventListener("paustik-notifications-changed",update);document.removeEventListener("visibilitychange",update);};
 },[refresh]);
 useIncomingRefresh(refresh);
 const eligible=(cart?.lines??[]).filter(l=>l.kind==="meal"||!l.requestId);
 const plans=(cart?.planDrafts??[]).filter(d=>d.dates.length>=3&&d.menuIds.length===d.dates.length);
 const choices:{key:string;name:string;lines:BookingLine[];min?:number;max?:number}[]=[...eligible.map(l=>({key:lineKey(l),name:l.quantity+" × "+l.name+(l.kind==="product"?" · Pantry":""),min:l.min,max:l.max,lines:[{id:l.id,quantity:l.quantity,plan:false,...(l.kind==="product"?{kind:"product" as const,scheduledFor:l.scheduledFor}:{})}]})),
 ...plans.map(d=>({key:planDraftKey(d),name:d.kitchenName+" · "+d.dates.length+" "+t("days"),lines:d.menuIds.map(id=>({id,quantity:d.quantity,plan:true}))}))];
 const selected=choices.filter(c=>!skip.includes(c.key));
 const hasPantry=selected.some(c=>c.lines.some(l=>l.kind==="product"));
 const hasPlan=selected.some(c=>c.lines.some(l=>l.plan));
 const prepaidOnly=hasPantry||(!planPayLater&&hasPlan);
 const paymentMode=prepaidOnly?"prepaid":mode;
 const selection:BookingSelection={...(orderCredit&&serviceWallet&&paymentMode==="prepaid"?{serviceWallet:true as const}:{}),lines:selected.flatMap(c=>c.lines),mode:paymentMode,wallet:paymentMode==="prepaid"&&wallet,coupon,addressId:address||undefined};
 const key=JSON.stringify(selection),quote=review?.key===key?review:null;
 async function act(action:string,row?:RequestRow,code?:string){
  if(lock.current||launch.active)return;lock.current=true;setBusy(true);setError("");setMessage("");
  try{
   const requested={...selection,coupon:code===undefined?coupon:code.trim().toUpperCase()};
   const body=row?{action,id:row.id}:(action==="request"||action==="pay"||action==="reserve")?{action,id:quote?.id,revision:quote?.revision,selection:quote?.selection}:{action,selection:requested};
   const response=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
   const data=await response.json();
   if(!response.ok)throw Error(data.error||"Refresh to retry.");
   if(action==="quote"){setCoupon(requested.coupon);setCouponDraft(requested.coupon);setCouponHint(requested.coupon?w("Coupon applied","कूपन लागू हुआ","କୁପନ୍ ଲାଗୁ ହେଲା"):"");setReview({...data,key:JSON.stringify(requested),id:crypto.randomUUID()});return;}
   if(action==="withdraw"&&data.status!=="WITHDRAWN")throw Error("Request already closed. Refresh your orders.");
   if((action==="place"||action==="payRequest"||action==="pay"||action==="reserve")&&data.status==="PLACED"){
    const purchased=row?.lines??quote?.selection.lines??[];
    if(data.pay)launch.start({subscriptionId:data.id,expectedPaise:row?.summary.due??quote?.summary.due??0});
    for(const c of choices)if(c.lines.every(l=>purchased.some(p=>p.id===l.id&&(p.kind??"meal")===(l.kind??"meal")&&p.quantity===l.quantity&&p.plan===l.plan&&(!l.scheduledFor||p.scheduledFor===l.scheduledFor)))){
     if(c.key.startsWith("meal:")||c.key.startsWith("product:"))cart?.remove(c.key);else cart?.removePlanDraft(c.key);
    }
    cart?.refreshPending();
    window.dispatchEvent(new Event("paustik-cart-refresh"));
    window.dispatchEvent(new Event("paustik-wallet-updated"));
   }
   setReview(null);setServiceWallet(false);await refresh();
   window.dispatchEvent(new Event("paustik-notifications-changed"));
   setMessage(action==="request"?w("Sent to the kitchen","रसोई को भेजा गया","ରୋଷେଇଘରକୁ ପଠାଗଲା"):
    data.replayed?t("Check pending payments in your cart."):t("Updated"));
  }catch(e){const text=e instanceof Error?e.message:"Please retry.";if(code!==undefined)setCouponHint(text);else setError(text);}
  finally{lock.current=false;setBusy(false);}
 }
 const date=(slot:string)=>new Date(slot).toLocaleString(locale,{timeZone:"Asia/Kolkata",day:"numeric",month:"short",hour:"numeric",minute:"2-digit"});
 function bill(b:Bill){return <>
  {!kitchen&&b.delivery>0&&<small>{w("Menu prices may include part of delivery. Here, item prices exclude delivery. Each trip is charged once.","मेन्यू में डिलीवरी का कुछ हिस्सा शामिल हो सकता है। यहाँ सामान और डिलीवरी अलग हैं। हर ट्रिप का शुल्क एक बार लगता है।","ମେନୁ ଦରରେ ଡେଲିଭରି ଶୁଳ୍କର କିଛି ଅଂଶ ଥାଇପାରେ। ଏଠାରେ ସାମଗ୍ରୀ ଓ ଡେଲିଭରି ଦର ଅଲଗା। ପ୍ରତି ଟ୍ରିପ୍ ପାଇଁ ଥରେ ଶୁଳ୍କ ଲାଗେ।")}</small>}
  {!kitchen&&b.trips.length>1&&<p className="mb-group-note">{w("Meals from the same kitchen, to the same address at the same time, share one delivery. A different kitchen or delivery time is priced as a separate trip; a shared rider is not guaranteed at checkout.","एक ही रसोई, पते और समय के भोजन एक डिलीवरी में आते हैं। अलग रसोई या समय की डिलीवरी अलग होती है; चेकआउट पर एक ही राइडर की गारंटी नहीं है।","ସମାନ ରୋଷେଇଘର, ଠିକଣା ଓ ସମୟର ଭୋଜନ ଗୋଟିଏ ଡେଲିଭରିରେ ଆସେ। ଭିନ୍ନ ରୋଷେଇଘର ବା ସମୟର ଡେଲିଭରି ଭିନ୍ନ। ଚେକଆଉଟ୍‌ରେ ସମାନ ରାଇଡରର ଗ୍ୟାରେଣ୍ଟି ନାହିଁ।")}</p>}
  {groupKitchenTrips(b.trips,trip=>trip.kitchen,trip=>trip.kitchen).map(group=><section className="mb-kitchen-group" key={group.key}>
   <header className="mb-kitchen-head"><strong>{group.name}</strong>{!kitchen&&<small>{group.trips.length} {w("delivery groups","डिलीवरी समूह","ଡେଲିଭରି ଗୋଷ୍ଠୀ")} · {t("Delivery")} {money(group.trips.reduce((sum,trip)=>sum+trip.delivery,0))}</small>}</header>
   {group.trips.map((trip,i)=><div className="mb-trip" key={trip.slot+":"+i}>
   <strong>{date(trip.slot)} IST</strong>{!kitchen&&trip.items?.length?trip.items.map((item,j)=><div className="mb-line" key={j}><span>{item.quantity} × {item.name} · {money(item.unitPaise)}</span><strong>{money(item.linePaise)}</strong></div>):<span>{trip.meals.join(" · ")}</span>}
   <small>{t("Food subtotal")} {money(trip.food)}{!kitchen&&<> · {t("Delivery")} {money(trip.delivery)}{trip.fee!==undefined&&<> · {t("Platform fee")} {money(trip.fee)}</>}{!!trip.discount&&<> · {t("Coupon")} −{money(trip.discount)}</>}{b.mode==="delivery"&&<> · {t("Pay later fee")} {money(PAY_LATER_TRIP_FEE_PAISE)} · <strong>{t("Due at delivery")} {money(trip.due)}</strong></>}</>}</small>
  </div>)}
  </section>)}
  {!kitchen&&<details className="pk-bill" open={b.mode==="delivery"}><summary>{w("Bill breakdown","बिल का विवरण","ବିଲ୍ ବିବରଣୀ")} <strong>{money(b.due)}</strong></summary><dl>{[[t("Food subtotal"),b.food],[t("Delivery"),b.delivery],[t("Platform fee"),b.platform],[t("Pay later fee"),b.extra],[t("Coupon"),-b.discount],[t("Total"),b.total??b.due+b.wallet],["Paustik Pay",-b.wallet],[w("Amount due","देय राशि","ଦେୟ ରାଶି"),b.due]].map(([label,n],i)=>n||i===5||i===7?<div key={i}><dt>{label}</dt><dd>{money(Number(n))}</dd></div>:null)}</dl></details>}
 </>}

 const {visible,action,waiting}=cartReviewAction(kitchen,choices.length,rows,!!quote);

 const cancelLabel=(r:RequestRow)=>r.lines?.length&&r.lines.every(l=>l.plan)?"Cancel subscription":"Cancel request";
 const next=action==="request"&&quote?<div className="pk-reserve">
   {<OrderSwipe key={quote.id+":"+quote.revision} total={(quote.summary.total??quote.summary.due+quote.summary.wallet)/100} discount={quote.summary.discount/100} due={quote.summary.due/100}
    label={paymentMode==="delivery"||!quote.summary.due?"Swipe to reserve":"Slide to pay"} confirmLabel={paymentMode==="delivery"?"Pay later":"Pay now"} disabled={!selected.length||launch.active} busy={busy} onConfirm={()=>void act(paymentMode==="delivery"?"reserve":"pay")}/>}
  </div>:action==="quote"?<button className="button mb-review-button" type="button" disabled={busy||!selected.length||launch.active} onClick={()=>void act("quote")}>{busy?"…":t("Review order")} →</button>:null;
 if(!rows.length&&(kitchen||!choices.length)&&!message&&!error)return null;
 const actionable=rows.filter(r=>kitchen?r.status==="REQUESTED"&&!r.accepted:r.status==="ACCEPTED");
 const requests=actionable.map(r=>({
   id:"booking:"+r.id+":"+r.status,icon:kitchen?"bell" as const:"pay" as const,title:kitchen?"Meal request":r.summary.mode==="delivery"?"Confirm order":"Payment requested",
   detail:r.summary.trips.flatMap(trip=>trip.meals).join(", "),
   meta:kitchen?date(r.summary.trips[0]?.slot??r.createdAt)+" IST":money(r.summary.due),
   actions:kitchen?[{label:"Accept order",primary:true,run:()=>void act("accept",r)},{label:"Decline",run:()=>void act("decline",r)}]:[{label:r.summary.mode==="delivery"?"Confirm order":r.summary.due?"Confirm payment":"Confirm order",primary:true,run:()=>void act("place",r)},{label:cancelLabel(r),run:()=>void act("withdraw",r)}]
 }));
 if(popupOnly)return <ActionRequestQueue popupOnly reminder items={requests} busy={busy||launch.active} error={error}/>;
 return <section className="mb-panel" id="meal-review">
  <ActionRequestQueue items={requests} title={kitchen?"Cooking requests":"Action required"} busy={busy||launch.active} error={error} popupOnly={!kitchen}/>
  <header><h2>{w("Reservations","ऑर्डर अनुरोध","ଅର୍ଡର ଅନୁରୋଧ")}</h2><button type="button" onClick={()=>void refresh()} disabled={busy}>{t("Refresh")}</button></header>
  {error&&<p role="alert">{t(error)}</p>}{message&&<p role="status">{message}</p>}
  {rows.map(r=><article key={r.id}><strong>#{r.id.slice(0,8).toUpperCase()} · {t(r.status==="DECLINED"?"Declined":r.status==="ACCEPTED"||r.accepted?"Accepted":"Pending")}</strong>
   <small>{w("Requested","अनुरोध","ଅନୁରୋଧ")} · {date(r.createdAt)} IST</small>
   {kitchen?<details className="pk-request-detail"><summary>{r.summary.trips.flatMap(trip=>trip.meals).join(", ")} · {date(r.summary.trips[0]?.slot??r.createdAt)} IST</summary>{bill(r.summary)}</details>:bill(r.summary)}
   {r.status!=="DECLINED"&&<small>{w("Expires","समाप्ति","ମିଆଦ")} · {date(r.expiresAt)} IST</small>}
   <div className="mb-actions">
   {kitchen&&r.status==="REQUESTED"&&!r.accepted&&<><button type="button" className="button" disabled={busy} onClick={()=>void act("accept",r)}>{t("Accept order")}</button>
    <button type="button" disabled={busy} onClick={()=>void act("decline",r)}>{t("Decline")}</button></>}
   {!kitchen&&(r.status==="ACCEPTED"||r.status==="REQUESTED"&&r.summary.mode==="prepaid")&&<OrderSwipe key={r.id} total={(r.summary.total??r.summary.due+r.summary.wallet)/100} discount={r.summary.discount/100} due={r.summary.due/100} label={r.summary.mode==="prepaid"&&r.summary.due?"Slide to pay":"Swipe to order"} confirmLabel={r.summary.mode==="delivery"?"Pay on delivery (UPI)":r.summary.due?"Confirm payment":"Confirm order"} busy={busy} onConfirm={()=>void act(r.status==="REQUESTED"?"payRequest":"place",r)}/>}
   {!kitchen&&r.status!=="DECLINED"&&<SlideAction label={cancelLabel(r)} reverse disabled={busy||launch.active} onConfirm={()=>void act("withdraw",r)}/>}
   </div></article>)}
  {visible&&<fieldset disabled={busy||launch.active}>
   {waiting&&<p role="status">{w(
    "You can edit and review your cart. Changes won’t affect the request above. Finish that request before sending another.",
    "आप कार्ट बदल और देख सकते हैं। ऊपर का अनुरोध नहीं बदलेगा। नया अनुरोध भेजने से पहले पिछला पूरा करें।",
    "ଆପଣ କାର୍ଟ ବଦଳାଇ ଦେଖିପାରିବେ। ଉପର ଅନୁରୋଧ ବଦଳିବ ନାହିଁ। ନୂଆ ଅନୁରୋଧ ପୂର୍ବରୁ ପୂର୍ବଟି ସାରନ୍ତୁ।"
   )}</p>}
      {choices.map(c=><div className="mb-line" key={c.key}><label className="mb-choice"><input type="checkbox" checked={!skip.includes(c.key)} onChange={()=>setSkip(skip.includes(c.key)?skip.filter(k=>k!==c.key):[...skip,c.key])}/><span>{c.name}</span></label>
    {c.min!==undefined&&<div className="mb-actions mb-quantity"><button type="button" aria-label={t("Decrease quantity")} disabled={c.lines[0].quantity<=c.min} onClick={()=>cart?.quantity(c.key,c.lines[0].quantity-1)}>−</button><strong aria-live="polite">{c.lines[0].quantity}</strong><button type="button" aria-label={t("Increase quantity")} disabled={c.lines[0].quantity>=(c.key.startsWith("meal:")?Math.min(5,c.max??5):c.max??100)} onClick={()=>cart?.quantity(c.key,c.lines[0].quantity+1)}>+</button><button type="button" onClick={()=>cart?.remove(c.key)}>{t("Remove")}</button></div>}</div>)}
   <SavedDeliveryAddressPicker value={address} onChange={setAddress} showAddressSummary/>
   {<div className="mb-actions mb-payment-modes">{(prepaidOnly?["prepaid"]:["prepaid","delivery"]).map(m=><button type="button" key={m} aria-pressed={paymentMode===m} disabled={hasPantry&&m==="delivery"} onClick={()=>{setMode(m);if(m==="delivery")setWallet(false);}}>
    {m==="prepaid"?t("Pay now"):t("Pay later")}</button>)}</div>}
   <small>{paymentMode==="delivery"?<>{t("Pay at delivery · ₹5 extra per delivery")} · {t("Reserve now. Pay by QR at handover.")}{hasPlan&&<> · {t("Pay each scheduled delivery separately. The plan total and daily amounts are shown before confirmation.")}</>}</>:t("Payment reserves your order. The kitchen confirms before cooking.")}</small>
   {orderCredit&&paymentMode==="prepaid"&&<div className="pk-refund-choice">
    <small>{w("If the kitchen or delivery fails","रसोई या डिलीवरी विफल होने पर","ରୋଷେଇ କିମ୍ବା ଡେଲିଭରି ବିଫଳ ହେଲେ")}</small>
    <div><button type="button" aria-pressed={!serviceWallet} onClick={()=>setServiceWallet(false)}>{w("Refund to source","मूल खाते में","ମୂଳ ଖାତାକୁ")}</button>
    <button type="button" aria-pressed={serviceWallet} onClick={()=>setServiceWallet(true)}>{w("Refund to wallet","वॉलेट में","ୱାଲେଟକୁ")}</button></div>
    <small>{serviceWallet?w("Credit my eligible refund to Paustik Pay for future orders only. No cash withdrawal.","सिर्फ अगले ऑर्डर के लिए। नकद निकासी नहीं।","କେବଳ ଆଗାମୀ ଅର୍ଡର ପାଇଁ। ନଗଦ ଉଠାଣ ନାହିଁ।"):w("Wallet payments always return to Paustik Pay.","वॉलेट का पैसा वॉलेट में लौटेगा।","ୱାଲେଟ୍ ଟଙ୍କା ୱାଲେଟକୁ ଫେରିବ।")}</small>
   </div>}
   {hasPantry&&<small>{w("Pantry items share one prepaid payment. Existing Pantry requests stay separate.","पैंट्री सामान एक प्रीपेड भुगतान में शामिल हैं। पुराने अनुरोध अलग हैं।","ପ୍ୟାଣ୍ଟ୍ରି ସାମଗ୍ରୀ ଗୋଟିଏ ପ୍ରିପେଡ୍ ଦେୟରେ ରହିବ। ପୁରୁଣା ଅନୁରୋଧ ଅଲଗା ରହିବ।")}</small>}
   {paymentMode==="prepaid"&&<label className="mb-wallet"><input type="checkbox" checked={wallet} onChange={e=>setWallet(e.target.checked)}/>Paustik Pay</label>}
   <section className="mb-coupon mb-offers" aria-label={t("Coupon or voucher")}>
    <h3>{t("Coupon or voucher")}</h3>
    <div className="mb-actions"><input aria-label={t("Coupon or voucher")} maxLength={40} value={couponDraft} placeholder={w("Enter code","कोड दर्ज करें","କୋଡ୍ ଦିଅନ୍ତୁ")} onChange={e=>{setCouponDraft(e.target.value);setCouponHint("");}}/><button type="button" disabled={!couponDraft.trim()||!selected.length} onClick={()=>void act("quote",undefined,couponDraft)}>{t("Apply")}</button>{coupon&&<button type="button" onClick={()=>void act("quote",undefined,"")}>{t("Remove")}</button>}</div>
    {!quote?<p>{w("Choose a payment option to check your total and offers.","उपलब्ध कूपन और पात्रता देखने के लिए ऑर्डर देखें।","ଉପଲବ୍ଧ କୁପନ୍ ଏବଂ ଯୋଗ୍ୟତା ପାଇଁ ଅର୍ଡର ଦେଖନ୍ତୁ।")}</p>:<>
      <h4>{w("Available offers","उपलब्ध ऑफ़र","ଉପଲବ୍ଧ ଅଫର୍")}</h4>
      {!quote.offers?.length&&<p>{w("No active coupon codes right now. Any automatic savings are included in your bill.","अभी कोई सक्रिय कूपन नहीं है। स्वतः छूट बिल में शामिल है।","ବର୍ତ୍ତମାନ ସକ୍ରିୟ କୁପନ୍ ନାହିଁ। ସ୍ୱୟଂଚାଳିତ ସଞ୍ଚୟ ବିଲରେ ଅଛି।")}</p>}
      {quote.offers?.map(offer=>{
        const reason=offer.eligible?w("Eligible · save","पात्र · बचत","ଯୋଗ୍ୟ · ସଞ୍ଚୟ")+" ₹"+offer.saving.toFixed(2):
          offer.reason==="minimum"?w("Minimum food spend","न्यूनतम भोजन राशि","ସର୍ବନିମ୍ନ ଖାଦ୍ୟ ମୂଲ୍ୟ")+" ₹"+offer.minimumSpend:
          offer.reason==="used"?w("Already used","पहले इस्तेमाल हुआ","ପୂର୍ବରୁ ବ୍ୟବହୃତ"):
          offer.reason==="limit"?w("Usage limit reached","उपयोग सीमा पूरी","ବ୍ୟବହାର ସୀମା ପୂର୍ଣ୍ଣ"):
          offer.reason==="first"?w("First order only","केवल पहला ऑर्डर","କେବଳ ପ୍ରଥମ ଅର୍ଡର"):
          offer.reason==="stage"?w("Not eligible for this order number","इस ऑर्डर क्रम के लिए पात्र नहीं","ଏହି ଅର୍ଡର କ୍ରମ ପାଇଁ ଯୋଗ୍ୟ ନୁହେଁ"):
          w("No applicable discount on this order","इस ऑर्डर पर छूट लागू नहीं","ଏହି ଅର୍ଡରରେ ଛାଡ଼ ଲାଗୁ ନୁହେଁ");
        return <button type="button" key={offer.code} className="mb-offer-card" aria-pressed={coupon===offer.code} onClick={()=>{setCouponDraft(offer.code);setCouponHint(offer.code+" · "+reason);if(offer.eligible)void act("quote",undefined,offer.code);}}>
          <span><strong>{offer.code}</strong><small>{reason}</small></span><span>{coupon===offer.code?w("Applied","लागू","ଲାଗୁ"):offer.eligible?t("Apply"):w("Check","जाँचें","ଯାଞ୍ଚ")}</span>
        </button>;
      })}
    </>}
    {couponHint&&<p role="status">{couponHint}</p>}
    {!!quote?.summary.discount&&<strong>{w("You save","आपकी बचत","ଆପଣଙ୍କ ସଞ୍ଚୟ")} {money(quote.summary.discount)}</strong>}
   </section>
   {quote&&<section className="mb-summary"><h3>{w("Order details","ऑर्डर का विवरण","ଅର୍ଡର ବିବରଣୀ")}</h3><small>{quote.address}</small>
    <div className="pk-trip-total"><span>{w("Delivery groups","डिलीवरी समूह","ଡେଲିଭରି ଗୋଷ୍ଠୀ")} · {quote.summary.trips.length}</span><strong>{w("Amount due","देय राशि","ଦେୟ ରାଶି")} {money(quote.summary.due)}</strong></div>
    {bill(quote.summary)}</section>}
   {next}
  </fieldset>}
 </section>;
}
