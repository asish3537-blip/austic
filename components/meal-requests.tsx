"use client";
import {useState,useRef,useEffect,useCallback} from "react";
import {useBookingMode} from "./meal-booking-mode";
import {useCustomerCart} from "./customer-cart-provider";
import {useUiLanguage} from "./ui-language";
import {SavedDeliveryAddressPicker} from "./saved-delivery-address";
import {planDraftKey} from "@/lib/customer-plan-draft";
import {lineKey} from "@/lib/customer-cart";
import "./meal-requests.css";

type Trip={kitchen:string;slot:string;meals:string[];food:number;delivery:number;due:number};
type Bill={trips:Trip[];food:number;delivery:number;platform:number;discount:number;extra:number;wallet:number;due:number;mode:string};
type RequestRow={id:string;createdAt:string;summary:Bill;status:string;accepted:boolean;expiresAt:string;lines?:{id:string;quantity:number;plan:boolean}[]};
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
 const [review,setReview]=useState<{key:string;id:string;address:string;revision:string;summary:Bill}|null>(null);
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
 const meals=(cart?.lines??[]).filter(l=>l.kind==="meal");
 const plans=(cart?.planDrafts??[]).filter(d=>d.dates.length>=3&&d.menuIds.length===d.dates.length);
 const choices=[...meals.map(l=>({key:lineKey(l),name:l.quantity+" × "+l.name,lines:[{id:l.id,quantity:l.quantity,plan:false}]})),
 ...plans.map(d=>({key:planDraftKey(d),name:d.kitchenName+" · "+d.dates.length+" "+t("days"),lines:d.menuIds.map(id=>({id,quantity:d.quantity,plan:true}))}))];
 const selected=choices.filter(c=>!skip.includes(c.key));
 const selection={lines:selected.flatMap(c=>c.lines),mode,wallet,coupon,addressId:address||undefined};
 const key=JSON.stringify(selection),quote=review?.key===key?review:null;
 async function act(action:string,row?:RequestRow){
  if(lock.current)return;lock.current=true;setBusy(true);setError("");setMessage("");
  try{
   const body=row?{action,id:row.id}:action==="request"?{action,id:quote?.id,revision:quote?.revision,selection}:{action,selection};
   const response=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
   const data=await response.json();
   if(!response.ok)throw Error(data.error||"Refresh to retry.");
   if(action==="quote"){setReview({...data,key,id:crypto.randomUUID()});return;}
   if(action==="place"&&row){
    const purchased=row.lines??[];
    for(const c of choices)if(c.lines.every(l=>purchased.some(p=>p.id===l.id&&p.quantity===l.quantity&&p.plan===l.plan))){
     if(c.key.startsWith("meal:"))cart?.remove(c.key);else cart?.removePlanDraft(c.key);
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
  {b.trips.map((trip,i)=><div className="mb-trip" key={i}>
   <strong>{date(trip.slot)} IST · {trip.kitchen}</strong><span>{trip.meals.join(" · ")}</span>
   <small>{t("Meals")} {money(trip.food)}{!kitchen&&<> · {t("Delivery")} {money(trip.delivery)}{b.mode==="delivery"&&<> · QR {money(trip.due)}</>}</>}</small>
  </div>)}
  {!kitchen&&<dl>{[[t("Meals"),b.food],[t("Delivery"),b.delivery],[t("Platform fee"),b.platform],[t("Pay on delivery (UPI)"),b.extra],[t("Coupon"),-b.discount],["Paustik Pay",-b.wallet],[t("Total"),b.due]].map(([label,n],i)=>n||i===6?<div key={i}><dt>{label}</dt><dd>{money(Number(n))}</dd></div>:null)}</dl>}
 </>}
 const next=<button className="button" type="button" disabled={busy||!selected.length} onClick={()=>void act(quote?"request":"quote")}>{busy?"…":quote?w("Request reservation","आरक्षण का अनुरोध","ବୁକିଂ ଅନୁରୋଧ"):w("Review order","ऑर्डर देखें","ଅର୍ଡର ଦେଖନ୍ତୁ")} →</button>;
 const open=rows.some(r=>r.status!=="DECLINED");
 if(!rows.length&&(kitchen||!choices.length)&&!message&&!error)return null;
 return <section className="mb-panel" id="meal-review">
  <header><h2>{w("Meal requests","भोजन के अनुरोध","ଭୋଜନ ଅନୁରୋଧ")}</h2><button type="button" onClick={()=>void refresh()} disabled={busy}>{t("Refresh")}</button></header>
  {error&&<p role="alert">{t(error)}</p>}{message&&<p role="status">{message}</p>}
  {rows.map(r=><article key={r.id}><strong>#{r.id.slice(0,8).toUpperCase()} · {t(r.status==="DECLINED"?"Declined":r.status==="ACCEPTED"||r.accepted?"Accepted":"Pending")}</strong>
   <small>{w("Requested","अनुरोध","ଅନୁରୋଧ")} · {date(r.createdAt)} IST</small>
   {bill(r.summary)}
   {r.status!=="DECLINED"&&<small>{w("Expires","समाप्ति","ମିଆଦ")} · {date(r.expiresAt)} IST</small>}
   <div className="mb-actions">
   {kitchen&&!r.accepted&&<><button type="button" className="button" disabled={busy} onClick={()=>void act("accept",r)}>{t("Accept order")}</button>
    <button type="button" disabled={busy} onClick={()=>void act("decline",r)}>{t("Decline")}</button></>}
   {!kitchen&&r.status==="ACCEPTED"&&<button className="button" type="button" disabled={busy} onClick={()=>void act("place",r)}>{r.summary.mode==="delivery"?t("Pay on delivery (UPI)"):r.summary.due?w("Continue to payment","भुगतान करें","ଦେୟ ଦିଅନ୍ତୁ"):t("Confirm order")} · {money(r.summary.due)}</button>}
   {!kitchen&&r.status!=="DECLINED"&&<button type="button" disabled={busy} onClick={()=>void act("withdraw",r)}>{w("Withdraw request","अनुरोध वापस लें","ଅନୁରୋଧ ଫେରାନ୍ତୁ")}</button>}
   </div></article>)}
  {!kitchen&&!open&&!!choices.length&&<fieldset disabled={busy}>
   {next}
   {choices.map(c=><div className="mb-line" key={c.key}><label><input type="checkbox" checked={!skip.includes(c.key)} onChange={()=>setSkip(skip.includes(c.key)?skip.filter(k=>k!==c.key):[...skip,c.key])}/>{c.name}</label>
    {c.key.startsWith("meal:")&&<div className="mb-actions"><button type="button" aria-label={t("Decrease quantity")} disabled={c.lines[0].quantity<=1} onClick={()=>cart?.quantity(c.key,c.lines[0].quantity-1)}>−</button><button type="button" aria-label={t("Increase quantity")} disabled={c.lines[0].quantity>=5} onClick={()=>cart?.quantity(c.key,c.lines[0].quantity+1)}>+</button><button type="button" onClick={()=>cart?.remove(c.key)}>{t("Remove")}</button></div>}</div>)}
   <SavedDeliveryAddressPicker value={address} onChange={setAddress} showAddressSummary/>
   <div className="mb-actions">{["prepaid","delivery"].map(m=><button type="button" key={m} aria-pressed={mode===m} onClick={()=>{setMode(m);if(m==="delivery")setWallet(false);}}>
    {m==="prepaid"?w("Pay once","एक बार भुगतान","ଥରେ ଦେୟ"):t("Pay on delivery (UPI)")+" · "+w("₹5 per trip","₹5 प्रति डिलीवरी","ପ୍ରତି ଡେଲିଭରି ₹5")}</button>)}</div>
   {mode==="prepaid"&&<label><input type="checkbox" checked={wallet} onChange={e=>setWallet(e.target.checked)}/>Paustik Pay</label>}
   <details className="mb-coupon" open={!!coupon}><summary>{t("Coupon or voucher")}</summary><div className="mb-actions"><input aria-label={t("Coupon or voucher")} maxLength={40} value={coupon} onChange={e=>setCoupon(e.target.value)}/><button type="button" disabled={!coupon.trim()} onClick={()=>void act("quote")}>{t("Apply")}</button>{coupon&&<button type="button" onClick={()=>{setCoupon("");setReview(null);setError("")}}>{t("Remove")}</button>}</div>
    {!!quote?.summary.discount&&<strong role="status">{w("You save","आपकी बचत","ଆପଣଙ୍କ ସଞ୍ଚୟ")} {money(quote.summary.discount)}</strong>}
   </details>
   {quote&&<section className="mb-summary"><h3>{w("Order details","ऑर्डर का विवरण","ଅର୍ଡର ବିବରଣୀ")}</h3><small>{quote.address}</small>{bill(quote.summary)}</section>}
   {next}
  </fieldset>}
 </section>;
}
