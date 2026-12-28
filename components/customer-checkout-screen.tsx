"use client";
import Link from "next/link";
import {useState,useRef} from "react";
import {useRouter} from "next/navigation";
import {useCustomerCart} from "./customer-cart-provider";
import {CartLineDetails,CartLinePhoto,cancelCartRequest} from "./customer-cart-screen";
import {CheckoutReview,useCheckoutQuote} from "./checkout-review";
import {SavedDeliveryAddressPicker,useAddressDeliveryAvailability} from "./saved-delivery-address";
import {lineKey,type CartLine} from "@/lib/customer-cart";
import {cartDisplayLine,cartMoney as kitchenMoney} from "@/lib/customer-cart";
import {UiText,UiDate,useUiLanguage} from "./ui-language";

async function post(path:string,payload:object){
 const response=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
 const data=await response.json();
 if(!response.ok)throw Error(data.error||"Checkout could not complete. Try again.");
 return data;
}
export function CustomerCheckoutScreen({requestedKey}:{requestedKey?:string}){
 const cart=useCustomerCart(),{t}=useUiLanguage();
 const [completed,setCompleted]=useState<{url:string;name:string;due:number|null;cod?:boolean}|null>(null);
 const selected=cart?.lines.find(l=>lineKey(l)===requestedKey)??cart?.lines[0];
 if(!cart?.ready)return <main className="dashboard-shell"><p role="status">{t("Loading cart…")}</p></main>;
 return <main className="dashboard-shell paustik-checkout-page">
  <header className="paustik-flow-header"><Link className="text-link" href="/customer/cart">← {t("Back to cart")}</Link><h1>{t("Checkout")}</h1></header>
  {completed?<section className="dashboard-card paustik-checkout-result" role="status"><h2>{completed.due && completed.due>0 && !completed.cod ? "Reserved · payment pending" : t("Order saved")}</h2><p>{completed.name}</p>{completed.due!==null&&completed.due>0&&<p>{t(completed.cod?"Pay on delivery (UPI)":"Pay in Orders")}: {kitchenMoney(completed.due)}</p>}<Link className="button" href={completed.url}>{completed.due && completed.due>0 && !completed.cod ? "Pay to confirm" : t("View order")}</Link>{cart.lines.length>0&&<button type="button" className="button button-quiet" onClick={()=>setCompleted(null)}>{t("Review next item")} ({cart.lines.length}) →</button>}</section>:!selected?<div className="dashboard-card"><p>{t("Your cart is empty")}</p><Link href="/customer/cart">{t("Back to cart")}</Link></div>:<>
   {cart.lines.length>1&&<section className="paustik-checkout-items"><h2>{cart.lines.length} {t("selected items")}</h2><p>{t("Review each order separately")}</p><nav aria-label={t("Selected items")}>{cart.lines.map(line=><Link className="checkout-item-tab" key={lineKey(line)} aria-current={lineKey(selected)===lineKey(line)?"true":undefined} href={"/customer/checkout?item="+encodeURIComponent(lineKey(line))}><span>{line.quantity} × {line.name}</span><strong>{kitchenMoney(cartDisplayLine(line))}</strong></Link>)}</nav></section>}
   <CheckoutLine key={lineKey(selected)+":"+selected.quantity} line={selected} onComplete={data=>{setCompleted({name:selected.name,...data});cart.remove(lineKey(selected));}}/>
  </>}
 </main>;
}
function CheckoutLine({line,onComplete}:{line:CartLine;onComplete:(data:{url:string;due:number|null;cod?:boolean})=>void}){
 const cart=useCustomerCart(),{t}=useUiLanguage(),router=useRouter();
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[retry,setRetry]=useState(0);
 const [productAddress,setProductAddress]=useState(line.kind==="product"?line.addressId||"":"");
 const submitting=useRef(false);
 const requestId=line.kind==="product"?line.requestId:undefined;
 const review=useCheckoutQuote(line.kind==="meal"?{menuIds:[line.id],quantity:line.quantity}:requestId?{productRequestId:requestId,quantity:1}:null);
 const delivery=useAddressDeliveryAvailability(line.kind==="meal"?line.id:undefined,review.quote?.addressId??review.addressId,retry);
 async function beginProduct(){
  if(line.kind!=="product"||submitting.current)return;
  submitting.current=true;setBusy(true);setError("");
  try{const result=await post("/api/marketplace/product-requests",{action:"create",productId:line.id,quantity:line.quantity,...(productAddress?{addressId:productAddress}:{}),...(line.scheduledFor?{scheduledFor:line.scheduledFor}:{})});cart?.saveRequest(lineKey(line),result.id,0);}
  catch(cause){setError(cause instanceof Error?cause.message:"Product checkout could not load.");}
  finally{submitting.current=false;setBusy(false);}
 }
 async function confirm(){
  if(!review.quote||submitting.current)return;submitting.current=true;setBusy(true);setError("");
  try{
   const q=review.quote;
   const result=line.kind==="meal"?await post("/api/marketplace/orders",{menuId:line.id,quantity:line.quantity,cod:q.cod,skipWallet:q.skipWallet,quoteId:q.quoteId,addressId:q.addressId,couponCode:q.couponCode}):await post("/api/marketplace/product-requests",{action:"confirm",requestId:line.requestId,version:line.requestVersion??0,cod:q.cod,skipWallet:q.skipWallet,quoteId:q.quoteId,couponCode:q.couponCode});
   if(!result.orderId)throw Error("The order was not confirmed. Check Orders before retrying.");
   window.dispatchEvent(new Event("paustik-wallet-updated"));
   onComplete({url:(line.kind==="meal"?"/customer/orders#order-":"/customer/purchases#order-")+encodeURIComponent(result.orderId),cod:q.cod,due:typeof result.amountDue==="number"?result.amountDue:null});router.refresh();
  }catch(cause){setError(cause instanceof Error?cause.message:"Checkout failed. Check your order history before retrying.");}
  finally{submitting.current=false;setBusy(false);}
 }
 return <div className="paustik-checkout-layout"><section className="paustik-checkout-selected">
   <h2>{t("Selected item")}</h2><article className="paustik-checkout-line"><CartLinePhoto line={line}/><div className="paustik-cart-line-info"><CartLineDetails line={line}/><span>{line.quantity} × {kitchenMoney(line.price)} · {t("Food only")}</span><strong className="checkout-selected-subtotal">{kitchenMoney(review.quote?.mealDeliveryDisplay?.menuSubtotal??cartDisplayLine(line))}</strong>{(review.quote?.mealDeliveryDisplay?.includedDelivery??(line.kind==="meal"?line.deliveryContribution:0)??0)>0&&<small>{t(review.quote?"Includes ASAP delivery contribution":"Includes estimated ASAP delivery contribution")} {kitchenMoney(review.quote?.mealDeliveryDisplay?.includedDelivery??(line.kind==="meal"?line.deliveryContribution??0:0))}</small>}</div></article>
   {!review.quote&&<dl className="checkout-preview-bill"><div><dt>{t("Estimated meal subtotal")}</dt><dd>{kitchenMoney(cartDisplayLine(line))}</dd></div><div><dt>{t("ASAP delivery fee")}</dt><dd>{t("Calculated at checkout")}</dd></div></dl>}
   <Link className="text-link" href="/customer/cart">{t("Edit cart")} →</Link>
  </section><section className="paustik-checkout-details">
   <h2>{t("Delivery and payment")}</h2>
   {line.kind==="product"&&!requestId?<><SavedDeliveryAddressPicker value={productAddress} onChange={setProductAddress} showAddressSummary/><p className="checkout-step-message">{t("Review the delivery time and full bill before placing your order. No payment is taken at this step.")}</p><button type="button" className="button paustik-order-action" onClick={()=>void beginProduct()} disabled={busy}>{t(busy?"Preparing checkout…":"Review delivery and total")} →</button></>:<>
    {review.quote?.scheduledFor&&<p className="checkout-scheduled"><strong>{t("Scheduled delivery")}</strong> · <UiDate value={review.quote.scheduledFor}/> IST</p>}
    <fieldset className="checkout-confirm-fields" disabled={busy}><CheckoutReview review={review} compact foodSubtotal={line.price*line.quantity}/></fieldset>
    {line.kind==="meal"&&<p role="status">{t(delivery?.message??"Checking delivery partners…")}{delivery&&!delivery.available&&<button type="button" className="plain-button" onClick={()=>setRetry(n=>n+1)}>{t("Retry")}</button>}</p>}
    <button type="button" className="button paustik-order-action" disabled={busy||!review.quote||review.savingEmails||(line.kind==="meal"&&!delivery?.available)} onClick={()=>void confirm()}>{t(busy?"Saving…":"Place order")}{!busy&&review.quote&&<> · {kitchenMoney(review.quote.total)}</>}</button>
    {line.kind==="product"&&<button disabled={busy} type="button" className="plain-button" onClick={async()=>{if(submitting.current)return;submitting.current=true;setBusy(true);setError("");try{await cancelCartRequest(line);cart?.clearRequest(lineKey(line));}catch(e){setError(e instanceof Error?e.message:"Could not restart checkout.");}finally{submitting.current=false;setBusy(false);}}}>{t(review.error?"Restart product checkout":"Change delivery address")}</button>}
   </>}
   {error&&<p role="alert" className="checkout-review-error"><UiText text={error}/></p>}
  </section></div>;
}
