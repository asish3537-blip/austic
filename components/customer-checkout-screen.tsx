"use client";
import Link from "next/link";
import {useState,useRef} from "react";
import {useRouter} from "next/navigation";
import {useCustomerCart} from "./customer-cart-provider";
import {CartLineDetails,CartLinePhoto,cancelCartRequest} from "./customer-cart-screen";
import {CheckoutReview,useCheckoutQuote} from "./checkout-review";
import {SavedDeliveryAddressPicker,useAddressDeliveryAvailability} from "./saved-delivery-address";
import {lineKey,type CartLine} from "@/lib/customer-cart";
import {cartMoney as kitchenMoney} from "@/lib/customer-cart";
import {UiText,useUiLanguage} from "./ui-language";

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
  {completed?<section className="dashboard-card paustik-checkout-result" role="status"><h2>{t("Order saved")}</h2><p>{completed.name}</p>{completed.due!==null&&completed.due>0&&<p>{t(completed.cod?"Pay on delivery (UPI)":"Pay in Orders")}: {kitchenMoney(completed.due)}</p>}<Link className="button" href={completed.url}>{t("View order")}</Link>{cart.lines.length>0&&<button type="button" className="button button-quiet" onClick={()=>setCompleted(null)}>{t("Review next item")} ({cart.lines.length}) →</button>}</section>:!selected?<div className="dashboard-card"><p>{t("Your cart is empty")}</p><Link href="/customer/cart">{t("Back to cart")}</Link></div>:<>
   {cart.lines.length>1&&<details className="paustik-checkout-items"><summary>{cart.lines.length} {t("selected items")} · {t("Review each order separately")}</summary>{cart.lines.map(line=><p key={lineKey(line)}><Link className="text-link" href={"/customer/checkout?item="+encodeURIComponent(lineKey(line))}>{line.quantity} × {line.name}{lineKey(selected)===lineKey(line)?" · "+t("Reviewing now"):""}</Link></p>)}</details>}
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
   const result=line.kind==="meal"?await post("/api/marketplace/orders",{menuId:line.id,quantity:line.quantity,cod:q.cod,quoteId:q.quoteId,addressId:q.addressId,couponCode:q.couponCode}):await post("/api/marketplace/product-requests",{action:"confirm",requestId:line.requestId,version:line.requestVersion??0,cod:q.cod,quoteId:q.quoteId,couponCode:q.couponCode});
   if(!result.orderId)throw Error("The order was not confirmed. Check Orders before retrying.");
   window.dispatchEvent(new Event("paustik-wallet-updated"));
   onComplete({url:(line.kind==="meal"?"/customer/orders#order-":"/customer/purchases#order-")+encodeURIComponent(result.orderId),cod:q.cod,due:typeof result.amountDue==="number"?result.amountDue:null});router.refresh();
  }catch(cause){setError(cause instanceof Error?cause.message:"Checkout failed. Check your order history before retrying.");}
  finally{submitting.current=false;setBusy(false);}
 }
 return <div className="paustik-checkout-layout"><section className="paustik-checkout-selected">
   <h2>{t("Selected item")}</h2><article className="paustik-checkout-line"><CartLinePhoto line={line}/><div className="paustik-cart-line-info"><CartLineDetails line={line}/><span>{line.quantity} × {kitchenMoney(line.price)}</span></div></article>
   <Link className="text-link" href="/customer/cart">{t("Edit cart")} →</Link>
  </section><section className="paustik-checkout-details">
   <h2>{t("Delivery and payment")}</h2>
   {line.kind==="product"&&!requestId?<><SavedDeliveryAddressPicker value={productAddress} onChange={setProductAddress}/><button type="button" className="button" onClick={()=>void beginProduct()} disabled={busy}>{t(busy?"Preparing checkout…":"Review delivery and total")}</button></>:<>
    <CheckoutReview review={review} compact/>
    {line.kind==="meal"&&<p role="status">{delivery?.message??t("Checking delivery partners…")}{delivery&&!delivery.available&&<button type="button" className="plain-button" onClick={()=>setRetry(n=>n+1)}>{t("Retry")}</button>}</p>}
    <button type="button" className="button paustik-order-action" disabled={busy||!review.quote||review.savingEmails||(line.kind==="meal"&&!delivery?.available)} onClick={()=>void confirm()}>{t(busy?"Saving…":"Place order")}</button>
    {line.kind==="product"&&review.error&&<button disabled={busy} type="button" className="plain-button" onClick={async()=>{if(submitting.current)return;submitting.current=true;setBusy(true);setError("");try{await cancelCartRequest(line);cart?.clearRequest(lineKey(line));}catch(e){setError(e instanceof Error?e.message:"Could not restart checkout.");}finally{submitting.current=false;setBusy(false);}}}>{t("Restart product checkout")}</button>}
   </>}
   {error&&<p role="alert" className="checkout-review-error"><UiText text={error}/></p>}
  </section></div>;
}
