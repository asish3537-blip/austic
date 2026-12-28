"use client";
import {splitFood} from "@/lib/settlement";
import {CustomerPaySummary} from "@/components/customer-pay-summary";
import Link from "next/link";
import {useState} from "react";
import {cartSubtotal,cartDisplayLine,cartDisplaySubtotal,cartMoney as kitchenMoney,lineKey,type CartLine} from "@/lib/customer-cart";
import {kitchenMenuDate} from "@/lib/customer-kitchen-types";
import {useCustomerCart} from "./customer-cart-provider";
import {MealCatalogPhoto} from "./catalog-meal";
import {ProductPhoto} from "./product-photo";
import {UiText,useUiLanguage} from "./ui-language";

export function CartLinePhoto({line}:{line:CartLine}){
 return line.kind==="meal"?<MealCatalogPhoto tier={line.tier} name={line.name} mealPeriod={line.mealPeriod}/>:<ProductPhoto product={{id:line.id,name:line.name,updatedAt:line.updatedAt||"",hasImage:line.hasImage,photoVerified:line.photoVerified,kitchen:line.kitchen}}/>;
}
export function CartLineDetails({line}:{line:CartLine}){
 const {locale}=useUiLanguage();
 return <><strong><UiText text={line.name}/></strong><small>{line.kitchen}</small><small>{line.kind==="meal"?kitchenMenuDate(line.serviceDate,locale)+" · "+line.deliveryTime+" IST":line.unit}</small></>;
}
export function CustomerCartScreen(){
 const cart=useCustomerCart(),{t}=useUiLanguage();
 const [error,setError]=useState(""),[busy,setBusy]=useState(false);
 async function change(line:CartLine,quantity?:number){
  if(!cart||busy)return;setError("");setBusy(true);
  try{if(line.kind==="product"&&line.requestId)await cancelCartRequest(line);if(quantity===undefined)cart.remove(lineKey(line));else cart.quantity(lineKey(line),quantity);}
  catch(e){setError(e instanceof Error?e.message:"Could not update cart.");}
  finally{setBusy(false);}
 }
 if(!cart?.ready)return <main className="dashboard-shell"><p role="status">{t("Loading cart…")}</p></main>;
 const deliveryKnown=cart.lines.every(line=>line.kind==="meal"&&line.deliveryEstimate!==undefined&&line.deliveryContribution!==undefined);
 const embeddedEstimate=cart.lines.reduce((sum,line)=>sum+(line.kind==="meal"?Math.round((line.deliveryContribution??0)*100):0),0)/100;
 const deliveryEstimate=cart.lines.reduce((sum,line)=>sum+(line.kind==="meal"?Math.round(((line.deliveryEstimate??0)-(line.deliveryContribution??0))*100):0),0)/100;
 const platformEstimate=cart.lines.reduce((sum,line)=>sum+(line.price>0?splitFood(line.price*line.quantity).platformFeePaise:0),0)/100;
 return <main className="dashboard-shell paustik-cart-page">
  <header className="paustik-flow-header"><Link className="text-link" href="/customer/dashboard?mode=once#customer-discover">← {t("Continue shopping")}</Link><h1>{t("Your cart")}</h1><p>{cart.lines.length} {t(cart.lines.length===1?"item":"items")}</p></header>
  <CustomerPaySummary/>
  {error&&<p role="alert" className="checkout-review-error">{error}</p>}
  {!cart.lines.length?<div className="dashboard-card paustik-cart-empty"><h2>{t("Your cart is empty")}</h2><p>{t("Choose a meal or homemade product to get started.")}</p><Link className="button" href="/customer/dashboard?mode=once#customer-discover">{t("Browse meals")}</Link><Link className="button button-quiet" href="/customer/marketplace">{t("Browse products")}</Link></div>:<div className="paustik-dedicated-cart-layout"><section aria-label={t("Selected items")} className="paustik-cart-list">{cart.lines.map(line=><article key={lineKey(line)} className="paustik-cart-line"><CartLinePhoto line={line}/><div className="paustik-cart-line-info"><CartLineDetails line={line}/><strong>{kitchenMoney(line.price)} · {t("Food only")}</strong>{line.kind==="meal"&&!!line.deliveryContribution&&<small>{t("Includes estimated ASAP delivery contribution")} {kitchenMoney(line.deliveryContribution)}</small>}<div className="paustik-quantity-controls"><button type="button" disabled={busy||line.quantity<=line.min} aria-label={t("Decrease quantity")} onClick={()=>void change(line,line.quantity-1)}>−</button><output>{line.quantity}</output><button type="button" disabled={busy||line.quantity>=(line.kind==="meal"?Math.min(5,line.max):line.max)} aria-label={t("Increase quantity")} onClick={()=>void change(line,line.quantity+1)}>+</button></div>{line.kind==="meal"&&line.quantity>5&&<small><UiText text="Reduce to five meals or request a bulk arrangement."/></small>}<div className="paustik-cart-line-actions"><button type="button" className="plain-button" disabled={busy} onClick={()=>void change(line)}>{t("Remove")}</button><Link className="text-link" href={"/customer/checkout?item="+encodeURIComponent(lineKey(line))}>{t("Checkout")} →</Link></div></div><strong className="paustik-cart-price">{kitchenMoney(cartDisplayLine(line))}</strong></article>)}</section>
    <aside className="paustik-cart-totals"><h2>{t("Order summary")}</h2><dl><div><dt>{t("Estimated meal subtotal")}</dt><dd>{kitchenMoney(cartDisplaySubtotal(cart.lines))}</dd></div>{embeddedEstimate>0&&<div><dt>{t("Includes estimated ASAP delivery contribution")}</dt><dd>{kitchenMoney(embeddedEstimate)}</dd></div>}<div><dt>{t("Platform fee")} · {t("Estimate")}</dt><dd>{kitchenMoney(platformEstimate)}</dd></div><div><dt>{t("ASAP delivery fee estimate")}</dt><dd>{deliveryKnown?kitchenMoney(deliveryEstimate):t("Calculated at checkout")}</dd></div><div><dt>{t(deliveryKnown?"Estimate before discounts":"Subtotal including platform fee")}</dt><dd>{kitchenMoney(deliveryKnown?cartDisplaySubtotal(cart.lines)+platformEstimate+deliveryEstimate:cartSubtotal(cart.lines)+platformEstimate+embeddedEstimate)}</dd></div></dl><p>{t("Each selection is reviewed as a separate order. Final prices and availability are checked at checkout.")}</p><Link className="button paustik-order-action" href="/customer/checkout">{t("Proceed to checkout")} →</Link><Link className="text-link" href="/customer/marketplace">{t("Browse homemade products")}</Link></aside>
  </div>}
 </main>;
}

export async function cancelCartRequest(line:CartLine){
 if(line.kind!=="product"||!line.requestId)return;
 const response=await fetch("/api/marketplace/product-requests",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"cancel",requestId:line.requestId,version:line.requestVersion??0})});
 if(response.ok)return;const data=await response.json().catch(()=>({}));
 if(data.error==="This offer expired. Start a new request."||data.error==="This request is already closed.")return;
 throw Error(data.error||"Could not cancel the unfinished product checkout. Check your Requests.");
}
