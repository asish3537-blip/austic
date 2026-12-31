"use client";
import {mealWeek} from "@/lib/meal-week";
import {MealRequests} from "./meal-requests";
import {useBookingMode} from "./meal-booking-mode";
import {splitFood} from "@/lib/settlement";
import {CustomerPaySummary} from "@/components/customer-pay-summary";
import Link from "next/link";
import {useState} from "react";
import {cartGroups,cartGroupKey,cartSubtotal,cartGroupDeliveryEstimate,cartMoney as kitchenMoney,lineKey,type CartLine} from "@/lib/customer-cart";
import {kitchenMenuDate} from "@/lib/customer-kitchen-types";
import {useCustomerCart} from "./customer-cart-provider";
import {MealCatalogPhoto} from "./catalog-meal";
import {ProductPhoto} from "./product-photo";
import {RazorpayPayment} from "./razorpay-payment";
import {planDraftHref,planDraftKey,type PlanDraft} from "@/lib/customer-plan-draft";
import type {PendingCartGroup} from "@/lib/pending-customer-cart";
import {UiDate,UiText,useUiLanguage} from "./ui-language";

export function CartLinePhoto({line}:{line:CartLine}){
 return line.kind==="meal"?<MealCatalogPhoto tier={line.tier} name={line.name} mealPeriod={line.mealPeriod}/>:<ProductPhoto product={{id:line.id,name:line.name,updatedAt:line.updatedAt||"",hasImage:line.hasImage,photoVerified:line.photoVerified,kitchen:line.kitchen}}/>;
}
export function CartLineDetails({line}:{line:CartLine}){
 const {locale}=useUiLanguage();
 return <><strong><UiText text={line.name}/></strong><small>{line.kitchen}</small><small>{line.kind==="meal"?kitchenMenuDate(line.serviceDate,locale)+" · "+line.deliveryTime+" IST":line.unit}</small></>;
}
export function CustomerCartScreen(){
 const booking=useBookingMode();
 const cart=useCustomerCart(),{t,language}=useUiLanguage();
 const [error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [activeGroup,setActiveGroup]=useState<string|null>(null),[excluded,setExcluded]=useState<string[]>([]);
 async function change(line:CartLine,quantity?:number){
  if(!cart||busy)return;setError("");setBusy(true);
  try{if(line.kind==="product"&&line.requestId)await cancelCartRequest(line);if(quantity===undefined)cart.remove(lineKey(line));else cart.quantity(lineKey(line),quantity);}
  catch(e){setError(e instanceof Error?e.message:"Could not update cart.");}
  finally{setBusy(false);}
 }
 if(!cart?.ready)return <main className="dashboard-shell"><p role="status">{t("Loading cart…")}</p></main>;
 const groups=cartGroups(booking?cart.lines.filter(l=>l.kind==="product"&&!!l.requestId):cart.lines);
 const count=(booking?cart.lines.filter(l=>l.kind==="meal").length:0)+groups.length+cart.pending.length+cart.planDrafts.length;
 const active=groups.find(group=>cartGroupKey(group[0])===activeGroup)??groups[0]??[];
 const selected=active.filter(line=>!excluded.includes(lineKey(line)));
 const subtotal=cartSubtotal(selected);
 const platformEstimate=subtotal>0?splitFood(subtotal).platformFeePaise/100:0;
 const deliveryEstimate=cartGroupDeliveryEstimate(selected);
 const activeKey=active.length?cartGroupKey(active[0]):"";
 const url="/customer/checkout?items="+encodeURIComponent(selected.map(lineKey).join(","));
 return <main className="dashboard-shell paustik-cart-page">
  <header className="paustik-flow-header"><Link className="text-link" href="/customer/dashboard?mode=once#customer-discover">← {t("Continue shopping")}</Link><h1>{t("Your cart")}</h1><p>{count} <UiText text={count===1?"order":"orders"}/>{cart.planDrafts.length>0&&<> · {cart.planDrafts.length} {cart.planDrafts.length===1?(language==="hi"?"सहेजी गई योजना":language==="or"?"ସଞ୍ଚିତ ଯୋଜନା":"saved plan"):<UiText text="saved plans"/>}</>}{cart.pending.length>0&&<> · {cart.pending.length} <UiText text="payment pending"/></>}</p></header>
  {booking&&<MealRequests/>}
  <CustomerPaySummary/>
  {error&&<p role="alert" className="checkout-review-error">{error}</p>}
  {cart.pendingError&&<p role="alert"><UiText text="Pending payments could not load."/> <button className="plain-button" type="button" onClick={cart.refreshPending}>{t("Retry")}</button></p>}
  {cart.pendingLoading&&!cart.pending.length&&<p role="status"><UiText text="Checking pending payments…"/></p>}
  {cart.pending.length>0&&<section aria-label={t("Pending payments")} className="paustik-cart-list" style={{marginBlock:"12px 20px"}}><h2><UiText text="Pending payments"/> · {cart.pending.length}</h2>{cart.pending.map(group=><PendingCartCard key={group.id} group={group}/>)}</section>}
  {cart.planDrafts.length>0&&<section aria-label={t("Saved meal plans")} className="paustik-cart-list" style={{marginBlock:"12px 20px"}}><h2><UiText text="Saved meal plans"/> · {cart.planDrafts.length}</h2>{cart.planDrafts.map(draft=><DraftPlanCard key={planDraftKey(draft)} draft={draft} onRemove={()=>cart.removePlanDraft(planDraftKey(draft))}/>)}</section>}
  {booking&&!groups.length?null:!cart.lines.length?(cart.pending.length||cart.planDrafts.length?<div className="dashboard-card paustik-cart-empty"><Link className="button button-quiet" href="/customer/dashboard?mode=once#customer-discover">{t("Browse meals")}</Link><Link className="button button-quiet" href="/customer/marketplace">{t("Browse products")}</Link></div>:!cart.pendingLoading&&!cart.pendingError?<div className="dashboard-card paustik-cart-empty"><h2>{t("Your cart is empty")}</h2><p>{t("Choose a meal or homemade product to get started.")}</p><Link className="button" href="/customer/dashboard?mode=once#customer-discover">{t("Browse meals")}</Link><Link className="button button-quiet" href="/customer/marketplace">{t("Browse products")}</Link></div>:null):<div className="paustik-dedicated-cart-layout"><section aria-label={t("Selected items")} className="paustik-cart-list">{groups.map(group=>{
   const key=cartGroupKey(group[0]),current=key===activeKey;
   return <section key={key} className="paustik-cart-group" style={{display:"grid",gap:8,minWidth:0}}>
    <button type="button" className={current?"button":"button button-light"} aria-pressed={current} onClick={()=>{setActiveGroup(key);setExcluded([]);}} style={{width:"100%",minHeight:44,textAlign:"left",whiteSpace:"normal"}}>{current?"✓ ":""}{group[0].kitchen} · {group.length} {t(group.length===1?"item":"items")}</button>
    {group[0].kind==="meal"&&<small>{group[0].serviceDate} · {group[0].deliveryTime} IST</small>}
    {group.map(line=><article key={lineKey(line)} className="paustik-cart-line">
     <CartLinePhoto line={line}/><div className="paustik-cart-line-info"><strong><UiText text={line.name}/></strong>{line.kind==="product"&&<small>{line.unit}</small>}
      <label style={{display:"flex",alignItems:"center",gap:8,minHeight:44}}><input type="checkbox" aria-label={t("Include in checkout")+" · "+line.name} checked={current&&!excluded.includes(lineKey(line))} disabled={busy} onChange={e=>{if(!current){setActiveGroup(key);setExcluded(group.filter(l=>lineKey(l)!==lineKey(line)).map(lineKey));}else setExcluded(prev=>e.target.checked?prev.filter(k=>k!==lineKey(line)):[...prev,lineKey(line)]);}}/><UiText text="Select"/></label>
      <div style={{display:"flex",alignItems:"center",flexWrap:"wrap",gap:4}}><div className="paustik-quantity-controls"><button type="button" disabled={busy||line.quantity<=line.min} aria-label={t("Decrease quantity")} onClick={()=>void change(line,line.quantity-1)}>−</button><output>{line.quantity}</output><button type="button" disabled={busy||line.quantity>=(line.kind==="meal"?Math.min(5,line.max):line.max)} aria-label={t("Increase quantity")} onClick={()=>void change(line,line.quantity+1)}>+</button></div>
      <div className="paustik-cart-line-actions"><button type="button" className="plain-button" disabled={busy} onClick={()=>void change(line)}>{t("Remove")}</button></div></div></div><strong className="paustik-cart-price">{kitchenMoney(line.price*line.quantity)}</strong></article>)}
   </section>;
  })}</section>
    <aside className="paustik-cart-totals"><h2>{t("Order summary")}</h2><dl><div><dt><UiText text="Selected items"/></dt><dd>{selected.length}</dd></div><div><dt><UiText text="Food subtotal"/></dt><dd>{kitchenMoney(subtotal)}</dd></div><div><dt>{t("Platform fee")} · {t("Estimate")}</dt><dd>{kitchenMoney(platformEstimate)}</dd></div><div><dt>{t("Delivery fee")}</dt><dd>{deliveryEstimate===null?t("Calculated at checkout"):kitchenMoney(deliveryEstimate)+" · "+t("Estimate")}</dd></div>{deliveryEstimate!==null&&<div><dt>{t("Estimate before discounts")}</dt><dd>{kitchenMoney(subtotal+platformEstimate+deliveryEstimate)}</dd></div>}</dl>{selected.length>1&&<p><UiText text={selected[0].kind==="meal"?"One order, one payment. Grouped meal delivery is capped at ₹19.":"One order, one payment. Delivery fee includes ₹10 once for the grouped delivery."}/></p>}{groups.length>1&&<p><UiText text="Choose one kitchen and delivery slot per checkout. Other items remain in your cart."/></p>}{selected.length?<Link className="button paustik-order-action" href={url}>{t("Proceed to checkout")} →</Link>:<button className="button paustik-order-action" disabled>{t("Proceed to checkout")}</button>}<Link className="text-link" href="/customer/marketplace">{t("Browse homemade products")}</Link></aside>
  </div>}
 </main>;
}

function DraftPlanCard({draft,onRemove}:{draft:PlanDraft;onRemove:()=>void}){
 const {t,locale}=useUiLanguage();
 const [confirmRemove,setConfirmRemove]=useState(false);
 const week=mealWeek(draft.dates,locale);
 const subtotal=draft.meals.reduce((n,m)=>n+Math.round(m.price*draft.quantity*100),0)/100;
 return <article className="dashboard-card" style={{display:"grid",gap:10,minWidth:0}}>
  <div style={{display:"flex",justifyContent:"space-between",gap:8,flexWrap:"wrap",alignItems:"center"}}><strong>{draft.kitchenName}</strong><span className="status-pill"><UiText text="Draft · not reserved"/></span></div>
  {week&&<div><strong>{week.title}</strong><br/><small>{week.range}</small></div>}
  <small><UiText text="Meal plan"/> · <UiText text={draft.period==="LUNCH"?"Lunch":draft.period==="BREAKFAST"?"Breakfast":"Dinner"}/> · {draft.dates.length} <UiText text={draft.dates.length===1?"day":"days"}/> · {draft.quantity} <UiText text="servings per day"/></small>
  {draft.dates.slice().sort().map(date=>{const meal=draft.meals.find(m=>m.serviceDate===date);return <div key={date} style={{minWidth:0,overflowWrap:"anywhere"}}><small>{kitchenMenuDate(date,locale)}</small><p style={{margin:0}}>{meal?<>{draft.quantity} × {meal.name}{meal.deliveryTime&&<> · {meal.deliveryTime} IST</>}</>:<UiText text="Meal not selected yet"/>}</p></div>})}
  {draft.meals.length>0&&<div style={{display:"flex",justifyContent:"space-between",gap:8}}><strong><UiText text="Food subtotal"/> · <UiText text="Estimate"/></strong><strong>{kitchenMoney(subtotal)}</strong></div>}
  <small><UiText text="Prices and availability will be checked when you resume."/></small>
  <Link className="button" href={planDraftHref(draft)}>{t("Continue meal plan")} →</Link>
  {confirmRemove?<div style={{display:"flex",flexWrap:"wrap",gap:8}}><button type="button" className="button button-quiet" onClick={onRemove}>{t("Remove saved plan")}</button><button type="button" className="plain-button" onClick={()=>setConfirmRemove(false)}>{t("Keep plan")}</button></div>:<button type="button" className="plain-button" onClick={()=>setConfirmRemove(true)}>{t("Remove")}</button>}
 </article>;
}

function PendingCartCard({group}:{group:PendingCartGroup}){
 const {t}=useUiLanguage();
 return <article className="dashboard-card" style={{display:"grid",gap:10,minWidth:0}}>
  <div style={{display:"flex",justifyContent:"space-between",gap:8,flexWrap:"wrap",alignItems:"center"}}><strong>{group.kitchen}</strong><span className="status-pill"><UiText text="Payment pending"/></span></div>
  <small><UiText text={group.kind==="weekly"?"Meal plan":group.kind==="product"?"Paustik Pantry":"Meal order"}/> · {group.days.length} <UiText text={group.days.length===1?"delivery":"deliveries"}/></small>
  {group.days.map(day=><div key={day.id} style={{minWidth:0,overflowWrap:"anywhere"}}><small><UiDate value={day.scheduledFor}/> IST</small><p style={{margin:0}}>{day.items.map(i=>i.quantity+" × "+i.mealName).join(", ")}</p></div>)}
  {group.deadline&&<small><UiText text="Pay before"/> <UiDate value={group.deadline}/> IST</small>}
  <div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center"}}><strong><UiText text="Remaining payable"/></strong><strong>{group.amountDue===null?"—":kitchenMoney(group.amountDue)}</strong></div>
  {group.payable&&(group.subscriptionId?<RazorpayPayment subscriptionId={group.subscriptionId} test={group.weeklyTest} fullPlan={group.fullPlan}/>:group.orderId?<RazorpayPayment orderId={group.orderId}/>:null)}
  <Link className="button button-quiet" href={group.href}>{t(group.payable?"View order":"Review payment in Orders")} →</Link>
 </article>;
}

export async function cancelCartRequest(line:CartLine){
 if(line.kind!=="product"||!line.requestId)return;
 const response=await fetch("/api/marketplace/product-requests",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"cancel",requestId:line.requestId,version:line.requestVersion??0})});
 if(response.ok)return;const data=await response.json().catch(()=>({}));
 if(data.error==="This offer expired. Start a new request."||data.error==="This request is already closed.")return;
 throw Error(data.error||"Could not cancel the unfinished product checkout. Check your Requests.");
}
