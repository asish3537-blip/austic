"use client";
import {useState,useRef,useEffect,useCallback} from "react";
import {OrderSwipe} from "./order-swipe";
import {cartReviewAction} from "@/lib/cart-review-action";
import {ActionRequestQueue} from "./action-request-queue";
import {useIncomingRefresh} from "./delivery-chime";
import {useBookingMode} from "./meal-booking-mode";
import {useCustomerCart} from "./customer-cart-provider";
import {useUiLanguage} from "./ui-language";
import {SavedDeliveryAddressPicker} from "./saved-delivery-address";
import {planDraftKey} from "@/lib/customer-plan-draft";
import {lineKey} from "@/lib/customer-cart";
import "./meal-requests.css";

type Trip={kitchen:string;slot:string;meals:string[];items?:{name:string;kind:string;quantity:number;unitPaise:number;linePaise:number}[];food:number;delivery:number;fee?:number;discount?:number;due:number};
type Bill={trips:Trip[];food:number;delivery:number;platform:number;discount:number;extra:number;wallet:number;total?:number;due:number;mode:string};
type BookingLine={id:string;kind?:"meal"|"product";quantity:number;plan:boolean;scheduledFor?:string};
type BookingSelection={lines:BookingLine[];mode:string;wallet:boolean;coupon:string;addressId?:string};
type RequestRow={id:string;createdAt:string;summary:Bill;status:string;accepted:boolean;expiresAt:string;lines?:BookingLine[]};
const money=(n:number)=>"₹"+(n/100).toFixed(2);
const path="/api/meal-bookings";
export function MealRequests({kitchen=false}:{kitchen?:boolean}){
 const enabled=useBookingMode();
 return enabled?<RequestPanel kitchen={kitchen}/>:null;
}
function RequestPanel({kitchen}:{kitchen:boolean}){
 const cart=useCustomerCart(),{t,locale,language}=useUiLanguage();
 const w=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 const [rows,setRows]=useState<RequestRow[]>([]),[error,setError]=useState(""),[message,setMessage]=useState("");
 const [address,setAddress]=useState(""),[wallet,setWallet]=useState(false),[coupon,setCoupon]=useState("");
 const [mode,setMode]=useState("prepaid"),[skip,setSkip]=useState<string[]>([]);
 const [busy,setBusy]=useState(false),lock=useRef(false);
 const [review,setReview]=useState<{key:string;id:string;address:string;revision:string;summary:Bill;selection:BookingSelection}|null>(null);
 const generation=useRef(0);
 const refresh=useCallback(async()=>{
  const n=++generation.current;
  try{const response=await fetch(path,{cache:"no-store"});if(!response.ok)throw Error();
   const data=await response.json();if(generation.current===n)setRows(data.requests??[]);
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
 const paymentMode=hasPantry?"prepaid":mode;
 const selection:BookingSelection={lines:selected.flatMap(c=>c.lines),mode:paymentMode,wallet:paymentMode==="prepaid"&&wallet,coupon,addressId:address||undefined};
 const key=JSON.stringify(selection),quote=review?.key===key?review:null;
 async function act(action:string,row?:RequestRow){
  if(lock.current)return;lock.current=true;setBusy(true);setError("");setMessage("");
  try{
   const body=row?{action,id:row.id}:action==="request"?{action,id:quote?.id,revision:quote?.revision,selection:quote?.selection}:{action,selection};
   const response=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
   const data=await response.json();
   if(!response.ok)throw Error(data.error||"Refresh to retry.");
   if(action==="quote"){setReview({...data,key,id:crypto.randomUUID()});return;}
   if(action==="place"&&row){
    const purchased=row.lines??[];
    for(const c of choices)if(c.lines.every(l=>purchased.some(p=>p.id===l.id&&(p.kind??"meal")===(l.kind??"meal")&&p.quantity===l.quantity&&p.plan===l.plan))){
     if(c.key.startsWith("meal:")||c.key.startsWith("product:"))cart?.remove(c.key);else cart?.removePlanDraft(c.key);
    }
    cart?.refreshPending();
    window.dispatchEvent(new Event("paustik-cart-refresh"));
    window.dispatchEvent(new Event("paustik-wallet-updated"));
   }
   setReview(null);await refresh();
   setMessage(action==="request"?w("Sent to the kitchen","रसोई को भेजा गया","ରୋଷେଇଘରକୁ ପଠାଗଲା"):
    action==="place"&&data.pay?w("Continue to payment below","नीचे भुगतान करें","ତଳେ ଦେୟ ଦିଅନ୍ତୁ"):t("Updated"));
  }catch(e){setError(e instanceof Error?e.message:"Please retry.");}
  finally{lock.current=false;setBusy(false);}
 }
 const date=(slot:string)=>new Date(slot).toLocaleString(locale,{timeZone:"Asia/Kolkata",day:"numeric",month:"short",hour:"numeric",minute:"2-digit"});
 function bill(b:Bill){return <>
  {!kitchen&&b.delivery>0&&<small>{w("Menu prices may include part of delivery. Here, item prices exclude delivery. Each trip is charged once.","मेन्यू में डिलीवरी का कुछ हिस्सा शामिल हो सकता है। यहाँ सामान और डिलीवरी अलग हैं। हर ट्रिप का शुल्क एक बार लगता है।","ମେନୁ ଦରରେ ଡେଲିଭରି ଶୁଳ୍କର କିଛି ଅଂଶ ଥାଇପାରେ। ଏଠାରେ ସାମଗ୍ରୀ ଓ ଡେଲିଭରି ଦର ଅଲଗା। ପ୍ରତି ଟ୍ରିପ୍ ପାଇଁ ଥରେ ଶୁଳ୍କ ଲାଗେ।")}</small>}
  {b.trips.map((trip,i)=><div className="mb-trip" key={i}>
   <strong>{date(trip.slot)} IST · {trip.kitchen}</strong>{!kitchen&&trip.items?.length?trip.items.map((item,j)=><div className="mb-line" key={j}><span>{item.quantity} × {item.name} · {money(item.unitPaise)}</span><strong>{money(item.linePaise)}</strong></div>):<span>{trip.meals.join(" · ")}</span>}
   <small>{t("Food subtotal")} {money(trip.food)}{!kitchen&&<> · {t("Delivery")} {money(trip.delivery)}{trip.fee!==undefined&&<> · {t("Platform fee")} {money(trip.fee)}</>}{!!trip.discount&&<> · {t("Coupon")} −{money(trip.discount)}</>}{b.mode==="delivery"&&<> · QR {money(trip.due)}</>}</>}</small>
  </div>)}
  {!kitchen&&<details className="pk-bill"><summary>{w("Bill breakdown","बिल का विवरण","ବିଲ୍ ବିବରଣୀ")} <strong>{money(b.due)}</strong></summary><dl>{[[t("Food subtotal"),b.food],[t("Delivery"),b.delivery],[t("Platform fee"),b.platform],[t("Pay on delivery (UPI)"),b.extra],[t("Coupon"),-b.discount],[t("Total"),b.total??b.due+b.wallet],["Paustik Pay",-b.wallet],[w("Amount due","देय राशि","ଦେୟ ରାଶି"),b.due]].map(([label,n],i)=>n||i===5||i===7?<div key={i}><dt>{label}</dt><dd>{money(Number(n))}</dd></div>:null)}</dl></details>}
 </>}

 const {visible,action,waiting}=cartReviewAction(kitchen,choices.length,rows,!!quote);
 const next=action==="request"&&quote?<OrderSwipe key={quote.id+":"+quote.revision} total={(quote.summary.total??quote.summary.due+quote.summary.wallet)/100} discount={quote.summary.discount/100} due={quote.summary.due/100} label="Swipe to send request" confirmLabel="Send to kitchen" disabled={!selected.length} busy={busy} onConfirm={()=>void act("request")}/>:action==="quote"?<button className="button mb-review-button" type="button" disabled={busy||!selected.length} onClick={()=>void act("quote")}>{busy?"…":w("Review order","ऑर्डर देखें","ଅର୍ଡର ଦେଖନ୍ତୁ")} →</button>:null;
 if(!rows.length&&(kitchen||!choices.length)&&!message&&!error)return null;
 const actionable=rows.filter(r=>kitchen?r.status==="REQUESTED"&&!r.accepted:r.status==="ACCEPTED");
 const requests=actionable.map(r=>({
   id:"booking:"+r.id+":"+r.status,title:kitchen?"Meal request":r.summary.mode==="delivery"?"Confirm order":"Payment requested",
   detail:r.summary.trips.flatMap(trip=>trip.meals).join(", "),
   meta:kitchen?date(r.summary.trips[0]?.slot??r.createdAt)+" IST":money(r.summary.due),
   actions:kitchen?[{label:"Accept order",primary:true,run:()=>void act("accept",r)},{label:"Decline",run:()=>void act("decline",r)}]:[{label:r.summary.mode==="delivery"?"Confirm order":r.summary.due?"Continue to payment":"Confirm order",primary:true,run:()=>void act("place",r)}]
 }));
 return <section className="mb-panel" id="meal-review">
  <ActionRequestQueue items={requests} title={kitchen?"Cooking requests":"Action required"} busy={busy} error={error} popupOnly={!kitchen}/>
  <header><h2>{w("Order requests","ऑर्डर अनुरोध","ଅର୍ଡର ଅନୁରୋଧ")}</h2><button type="button" onClick={()=>void refresh()} disabled={busy}>{t("Refresh")}</button></header>
  {error&&<p role="alert">{t(error)}</p>}{message&&<p role="status">{message}</p>}
  {rows.map(r=><article key={r.id}><strong>#{r.id.slice(0,8).toUpperCase()} · {t(r.status==="DECLINED"?"Declined":r.status==="ACCEPTED"||r.accepted?"Accepted":"Pending")}</strong>
   <small>{w("Requested","अनुरोध","ଅନୁରୋଧ")} · {date(r.createdAt)} IST</small>
   {kitchen?<details className="pk-request-detail"><summary>{r.summary.trips.flatMap(trip=>trip.meals).join(", ")} · {date(r.summary.trips[0]?.slot??r.createdAt)} IST</summary>{bill(r.summary)}</details>:bill(r.summary)}
   {r.status!=="DECLINED"&&<small>{w("Expires","समाप्ति","ମିଆଦ")} · {date(r.expiresAt)} IST</small>}
   <div className="mb-actions">
   {kitchen&&r.status==="REQUESTED"&&!r.accepted&&<><button type="button" className="button" disabled={busy} onClick={()=>void act("accept",r)}>{t("Accept order")}</button>
    <button type="button" disabled={busy} onClick={()=>void act("decline",r)}>{t("Decline")}</button></>}
   {!kitchen&&r.status==="ACCEPTED"&&<OrderSwipe key={r.id} total={(r.summary.total??r.summary.due+r.summary.wallet)/100} discount={r.summary.discount/100} due={r.summary.due/100} confirmLabel={r.summary.mode==="delivery"?"Pay on delivery (UPI)":r.summary.due?"Continue to payment":"Confirm order"} busy={busy} onConfirm={()=>void act("place",r)}/>}
   {!kitchen&&r.status!=="DECLINED"&&<button type="button" disabled={busy} onClick={()=>void act("withdraw",r)}>{w("Withdraw request","अनुरोध वापस लें","ଅନୁରୋଧ ଫେରାନ୍ତୁ")}</button>}
   </div></article>)}
  {visible&&<fieldset disabled={busy}>
   {waiting&&<p role="status">{w(
    "You can edit and review your cart. Changes won’t affect the request above. Finish that request before sending another.",
    "आप कार्ट बदल और देख सकते हैं। ऊपर का अनुरोध नहीं बदलेगा। नया अनुरोध भेजने से पहले पिछला पूरा करें।",
    "ଆପଣ କାର୍ଟ ବଦଳାଇ ଦେଖିପାରିବେ। ଉପର ଅନୁରୋଧ ବଦଳିବ ନାହିଁ। ନୂଆ ଅନୁରୋଧ ପୂର୍ବରୁ ପୂର୍ବଟି ସାରନ୍ତୁ।"
   )}</p>}
   {!quote&&next}
   {choices.map(c=><div className="mb-line" key={c.key}><label className="mb-choice"><input type="checkbox" checked={!skip.includes(c.key)} onChange={()=>setSkip(skip.includes(c.key)?skip.filter(k=>k!==c.key):[...skip,c.key])}/><span>{c.name}</span></label>
    {c.min!==undefined&&<div className="mb-actions mb-quantity"><button type="button" aria-label={t("Decrease quantity")} disabled={c.lines[0].quantity<=c.min} onClick={()=>cart?.quantity(c.key,c.lines[0].quantity-1)}>−</button><strong aria-live="polite">{c.lines[0].quantity}</strong><button type="button" aria-label={t("Increase quantity")} disabled={c.lines[0].quantity>=(c.key.startsWith("meal:")?Math.min(5,c.max??5):c.max??100)} onClick={()=>cart?.quantity(c.key,c.lines[0].quantity+1)}>+</button><button type="button" onClick={()=>cart?.remove(c.key)}>{t("Remove")}</button></div>}</div>)}
   <SavedDeliveryAddressPicker value={address} onChange={setAddress} showAddressSummary/>
   {process.env.NODE_ENV==="production" ? <p>{w("Pay once after kitchen approval. Portions are reserved when payment is verified.","रसोई की मंज़ूरी के बाद एक बार भुगतान करें। भुगतान की पुष्टि होने पर भोजन आरक्षित होगा।","ରୋଷେଇଘରର ଅନୁମୋଦନ ପରେ ଥରେ ଦେୟ ଦିଅନ୍ତୁ। ଦେୟ ନିଶ୍ଚିତ ହେଲେ ଭୋଜନ ସଂରକ୍ଷିତ ହେବ।")}</p> : <div className="mb-actions mb-payment-modes">{["prepaid","delivery"].map(m=><button type="button" key={m} aria-pressed={paymentMode===m} disabled={hasPantry&&m==="delivery"} onClick={()=>{setMode(m);if(m==="delivery")setWallet(false);}}>
    {m==="prepaid"?w("Pay once","एक बार भुगतान","ଥରେ ଦେୟ"):t("Pay on delivery (UPI)")+" · "+w("₹5 per trip","₹5 प्रति डिलीवरी","ପ୍ରତି ଡେଲିଭରି ₹5")}</button>)}</div>}
   {hasPantry&&<small>{w("Pantry items share one prepaid payment. Existing Pantry requests stay separate.","पैंट्री सामान एक प्रीपेड भुगतान में शामिल हैं। पुराने अनुरोध अलग हैं।","ପ୍ୟାଣ୍ଟ୍ରି ସାମଗ୍ରୀ ଗୋଟିଏ ପ୍ରିପେଡ୍ ଦେୟରେ ରହିବ। ପୁରୁଣା ଅନୁରୋଧ ଅଲଗା ରହିବ।")}</small>}
   {paymentMode==="prepaid"&&<label className="mb-wallet"><input type="checkbox" checked={wallet} onChange={e=>setWallet(e.target.checked)}/>Paustik Pay</label>}
   <details className="mb-coupon" open={!!coupon||!!quote?.summary.discount}><summary>{t("Coupon or voucher")}</summary><div className="mb-actions"><input aria-label={t("Coupon or voucher")} maxLength={40} value={coupon} onChange={e=>setCoupon(e.target.value)}/><button type="button" disabled={!coupon.trim()} onClick={()=>void act("quote")}>{t("Apply")}</button>{coupon&&<button type="button" onClick={()=>{setCoupon("");setReview(null);setError("")}}>{t("Remove")}</button>}</div>
    {!!quote?.summary.discount&&<strong role="status">{w("You save","आपकी बचत","ଆପଣଙ୍କ ସଞ୍ଚୟ")} {money(quote.summary.discount)}</strong>}
   </details>
   {quote&&<section className="mb-summary"><h3>{w("Order details","ऑर्डर का विवरण","ଅର୍ଡର ବିବରଣୀ")}</h3><small>{quote.address}</small>
    <div className="pk-trip-total"><span>{w("Delivery groups","डिलीवरी समूह","ଡେଲିଭରି ଗୋଷ୍ଠୀ")} · {quote.summary.trips.length}</span><strong>{w("Amount due","देय राशि","ଦେୟ ରାଶି")} {money(quote.summary.due)}</strong></div>
    {bill(quote.summary)}</section>}
   {next}
  </fieldset>}
 </section>;
}
