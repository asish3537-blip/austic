"use client";
import {useBookingMode} from "./meal-booking-mode";
import Link from "next/link";
import {useState,useRef} from "react";
import {useRouter} from "next/navigation";
import {useCustomerCart} from "./customer-cart-provider";
import {CartLineDetails,CartLinePhoto,cancelCartRequest} from "./customer-cart-screen";
import {OrderSwipe} from "./order-swipe";
import {CheckoutReview,useCheckoutQuote} from "./checkout-review";
import {SavedDeliveryAddressPicker,useAddressDeliveryAvailability} from "./saved-delivery-address";
import {lineKey,cartGroups,cartSubtotal,type CartLine} from "@/lib/customer-cart";
import {cartMoney as kitchenMoney} from "@/lib/customer-cart";
import {RazorpayPayment} from "./razorpay-payment";
import {UiText,UiDate,useUiLanguage} from "./ui-language";

async function post(path:string,payload:object){
 const response=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
 const data=await response.json();
 if(!response.ok)throw Error(data.error||"Checkout could not complete. Try again.");
 return data;
}
export function CustomerCheckoutScreen({requestedKey,requestedItems}:{requestedKey?:string;requestedItems?:string}){
 const cart=useCustomerCart(),{t}=useUiLanguage();
 const [completed,setCompleted]=useState<{url:string;name:string;due:number|null;cod?:boolean;orderId?:string}|null>(null);
 const booking=useBookingMode();
 const groups=cartGroups(cart?.lines??[]);
 const keys=requestedItems?.split(",")??(requestedKey?[requestedKey]:null);
 const selectedLines=keys?groups.find(g=>g.some(l=>keys.includes(lineKey(l))))?.filter(l=>keys.includes(lineKey(l)))??[]:groups[0]??[];
 const selected=selectedLines[0];
 const invalid=keys!==null&&(new Set(keys).size!==keys.length||selectedLines.length!==keys.length);
 if(!cart?.ready)return <main className="dashboard-shell"><p role="status">{t("Loading cart…")}</p></main>;
 if(booking&&selected&&(selected.kind==="meal"||!selected.requestId))return <main className="dashboard-shell"><Link className="button" href="/customer/cart#meal-review">{t(selected.kind==="meal"?"Pay to reserve meal":"Continue to payment")} →</Link></main>;
 return <main className="dashboard-shell paustik-checkout-page">
  <header className="paustik-flow-header"><Link className="text-link" href="/customer/cart">← {t("Back to cart")}</Link><h1>{t("Checkout")}</h1></header>
  {completed?<section className="dashboard-card paustik-checkout-result" role="status"><h2>{completed.due!==null&&completed.due>0&&!completed.cod?t("Reserved · payment pending"):completed.due===0&&!completed.cod?t("Payment confirmed."):t("Order saved")}</h2><p>{completed.name}</p>{completed.due!==null&&completed.due>0&&<p>{t(completed.cod?"Pay on delivery (UPI)":"Remaining payable")}: {kitchenMoney(completed.due)}</p>}{completed.orderId&&completed.due!==null&&completed.due>0&&!completed.cod&&<RazorpayPayment orderId={completed.orderId} onPaid={()=>setCompleted(prev=>prev?{...prev,due:0}:prev)}/>}<Link className="button button-quiet" href={completed.url}>{t("View order")}</Link>{(cart.pending.length+cartGroups(cart.lines).length+cart.planDrafts.length)>0&&<Link className="button button-quiet" href="/customer/cart">{t("Back to cart")} ({cart.pending.length+cartGroups(cart.lines).length+cart.planDrafts.length}) →</Link>}</section>:invalid?<div className="dashboard-card"><p><UiText text="These selections changed or require separate delivery. Review your cart."/></p><Link href="/customer/cart">{t("Back to cart")}</Link></div>:!selected?<div className="dashboard-card"><p>{t("Your cart is empty")}</p><Link href="/customer/cart">{t("Back to cart")}</Link></div>:<>
   {selectedLines.length>1?<GroupedCheckout key={selectedLines.map(l=>lineKey(l)+":"+l.quantity).join(",")} lines={selectedLines} onComplete={data=>{setCompleted({name:selectedLines.map(l=>l.name).join(", "),...data});selectedLines.forEach(l=>cart.remove(lineKey(l)));}}/>:
   <CheckoutLine key={lineKey(selected)+":"+selected.quantity} line={selected} onComplete={data=>{setCompleted({name:selected.name,...data});cart.remove(lineKey(selected));}}/>}
  </>}
 </main>;
}
function CheckoutLine({line,onComplete}:{line:CartLine;onComplete:(data:{url:string;due:number|null;cod?:boolean;orderId?:string})=>void}){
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
   onComplete({url:(line.kind==="meal"?"/customer/orders#order-":"/customer/purchases#order-")+encodeURIComponent(result.orderId),cod:q.cod,orderId:result.orderId,due:typeof result.amountDue==="number"?result.amountDue:null});router.refresh();
  }catch(cause){setError(cause instanceof Error?cause.message:"Checkout failed. Check your order history before retrying.");}
  finally{submitting.current=false;setBusy(false);}
 }
 return <div className="paustik-checkout-layout"><section className="paustik-checkout-selected">
   <h2>{t("Selected item")}</h2><article className="paustik-checkout-line"><CartLinePhoto line={line}/><div className="paustik-cart-line-info"><CartLineDetails line={line}/><span>{t("Quantity")}: {line.quantity}</span><strong className="checkout-selected-subtotal">{kitchenMoney(review.quote?.subtotal??line.price*line.quantity)}</strong></div></article>
   {!review.quote&&<dl className="checkout-preview-bill"><div><dt>{t("Estimated meal subtotal")}</dt><dd>{kitchenMoney(line.price*line.quantity)}</dd></div><div><dt>{t("ASAP delivery fee")}</dt><dd>{t("Calculated at checkout")}</dd></div></dl>}
   <Link className="text-link" href="/customer/cart">{t("Edit cart")} →</Link>
  </section><section className="paustik-checkout-details">
   <h2>{t("Delivery and payment")}</h2>
   {line.kind==="product"&&!requestId?<><SavedDeliveryAddressPicker value={productAddress} onChange={setProductAddress} showAddressSummary/><p className="checkout-step-message">{t("Review the delivery time and full bill before placing your order. No payment is taken at this step.")}</p><button type="button" className="button paustik-order-action" onClick={()=>void beginProduct()} disabled={busy}>{t(busy?"Preparing checkout…":"Review delivery and total")} →</button></>:<>
    {review.quote?.scheduledFor&&<p className="checkout-scheduled"><strong>{t("Scheduled delivery")}</strong> · <UiDate value={review.quote.scheduledFor}/> IST</p>}
    <fieldset className="checkout-confirm-fields" disabled={busy}><CheckoutReview review={review} compact foodSubtotal={line.price*line.quantity}/></fieldset>
    {line.kind==="meal"&&<p role="status">{t(delivery?.message??"Checking delivery partners…")}{delivery&&!delivery.available&&<button type="button" className="plain-button" onClick={()=>setRetry(n=>n+1)}>{t("Retry")}</button>}</p>}
    {review.quote?<OrderSwipe key={review.quote.quoteId} total={review.quote.total} discount={review.quote.discount} due={review.quote.amountDue} confirmLabel="Place order" disabled={review.savingEmails||(line.kind==="meal"&&!delivery?.available)} busy={busy} onConfirm={()=>void confirm()}/>:<button type="button" className="button paustik-order-action" disabled>{t("Place order")}</button>}
    {line.kind==="product"&&<button disabled={busy} type="button" className="plain-button" onClick={async()=>{if(submitting.current)return;submitting.current=true;setBusy(true);setError("");try{await cancelCartRequest(line);cart?.clearRequest(lineKey(line));}catch(e){setError(e instanceof Error?e.message:"Could not restart checkout.");}finally{submitting.current=false;setBusy(false);}}}>{t(review.error?"Restart product checkout":"Change delivery address")}</button>}
   </>}
   {error&&<p role="alert" className="checkout-review-error"><UiText text={error}/></p>}
  </section></div>;
}


function GroupedCheckout({lines,onComplete}:{lines:CartLine[];onComplete:(data:{url:string;due:number;orderId:string})=>void}){
 const {t}=useUiLanguage(),router=useRouter();
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const submitting=useRef(false),first=lines[0];
 const group={kind:first.kind,lines:lines.map(l=>({id:l.id,quantity:l.quantity})),...(first.kind==="product"&&first.scheduledFor?{scheduledFor:first.scheduledFor}:{})};
 const review=useCheckoutQuote({quantity:1,group},false,first.kind==="product"?first.addressId??"":"");
 async function confirm(){
  const q=review.quote;if(!q||submitting.current||!q.scheduledFor)return;
  submitting.current=true;setBusy(true);setError("");
  try{
   const result=await post("/api/checkout/group",{...group,scheduledFor:q.scheduledFor,addressId:q.addressId,quoteId:q.quoteId,couponCode:q.couponCode,skipWallet:q.skipWallet,cod:false});
   if(!result.orderId)throw Error("Check Orders before retrying.");
   window.dispatchEvent(new Event("paustik-wallet-updated"));
   onComplete({url:(first.kind==="product"?"/customer/purchases#order-":"/customer/orders#order-")+encodeURIComponent(result.orderId),due:result.amountDue,orderId:result.orderId});router.refresh();
  }catch(e){setError(e instanceof Error?e.message:"Checkout failed. Check Orders before retrying.");}
  finally{submitting.current=false;setBusy(false);}
 }
 return <div className="paustik-checkout-layout"><section className="paustik-checkout-selected">
 <h2><UiText text="One grouped order"/> · {lines.length} {t("items")}</h2><p>{first.kitchen}</p>
 {lines.map(line=><article className="paustik-checkout-line" key={lineKey(line)}><CartLinePhoto line={line}/><div className="paustik-cart-line-info"><strong><UiText text={line.name}/></strong>{line.kind==="product"&&<small>{line.unit}</small>}<span>{t("Quantity")}: {line.quantity}</span><strong>{kitchenMoney(line.price*line.quantity)}</strong></div></article>)}
 <Link className="text-link" href="/customer/cart">{t("Edit cart")} →</Link></section>
 <section className="paustik-checkout-details"><h2>{t("Delivery and payment")}</h2>
 {review.quote?.scheduledFor&&<p className="checkout-scheduled"><strong>{t("Scheduled delivery")}</strong> · <UiDate value={review.quote.scheduledFor}/> IST</p>}
 <fieldset className="checkout-confirm-fields" disabled={busy}><CheckoutReview review={review} compact foodSubtotal={cartSubtotal(lines)}/></fieldset>
 
 {review.quote?<OrderSwipe key={review.quote.quoteId} total={review.quote.total} discount={review.quote.discount} due={review.quote.amountDue} confirmLabel="Place order" disabled={review.savingEmails||!review.quote.scheduledFor} busy={busy} onConfirm={()=>void confirm()}/>:<button type="button" className="button paustik-order-action" disabled>{t("Place order")}</button>}
 {error&&<p role="alert" className="checkout-review-error"><UiText text={error}/></p>}
 </section></div>;
}
