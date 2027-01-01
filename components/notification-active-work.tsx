"use client";
import {KitchenPickupCode} from "./kitchen-pickup-code";
import Link from "next/link";
import {AppIcon} from "./app-icon";
import type { MouseEvent } from "react";
import type { ActiveWork } from "@/lib/active-work";
import { UiDate, UiText } from "@/components/ui-language";
import {DeliveryPaymentPrompt,CustomerDeliveryCode} from "./delivery-payment-prompt";

export function NotificationActiveWork({orders, href, showFooter=true, onOpen}:{orders:ActiveWork[];href:string;showFooter?:boolean;onOpen?: (event:MouseEvent<HTMLAnchorElement>,order:ActiveWork)=>void}) {
  return <>
    {orders.length ? <ul className="quick-orders pk-active-order-list">
      {orders.map(order=><li key={order.id}>
        <Link className="notification-open-item" prefetch={false} href={order.href} onClick={event=>onOpen?.(event,order)}>
          <span className="pk-notice-kind" aria-hidden="true"><AppIcon name={["PICKED_UP","OUT_FOR_DELIVERY","DELIVERY_ASSIGNED"].includes(order.status)?"route":order.paymentReview||order.paymentDuePaise?"pay":"orders"}/></span><span className="notification-entry-copy">
            <strong><UiText text={order.title}/></strong>
            {order.detail&&<p>{order.detail}</p>}
            <p className="pk-order-status-line"><UiText text={order.status.toLowerCase().replaceAll("_"," ")}/>{order.paymentStatus&&<> · <UiText text={order.paymentStatus==="PENDING"?"Payment pending":order.paymentStatus==="Cash due at delivery"?order.paymentStatus:order.paymentStatus.toLowerCase()}/></>}</p>
            {order.scheduledFor&&<time dateTime={order.scheduledFor}>
              <UiText text="Scheduled"/> · <UiDate value={order.scheduledFor}/> <UiText text="IST"/>
            </time>}
          </span>
          <span className="notification-details"><UiText text={order.href.startsWith("/customer/")&&order.paymentStatus==="PENDING"?"Pay & track":["PICKED_UP","OUT_FOR_DELIVERY","DELIVERY_ASSIGNED"].includes(order.status)?"Track delivery":"See details"}/> <span aria-hidden="true">›</span></span>
        </Link>
        <ActiveWorkPayment order={order}/>
      </li>)}
    </ul> : <p className="notification-empty"><UiText text="No active orders"/></p>}
    {showFooter&&<footer className="notification-feed-footer"><WorkspaceOrdersLink href={href}/></footer>}
  </>;
}

export function WorkspaceOrdersLink({href}:{href:string}){
  const destination=href==="/customer/orders"?"/customer/orders#order-history":href==="/delivery/dashboard#delivery-route"?"/delivery/dashboard#delivery-jobs":href;
  return <Link href={destination} prefetch={false} onNavigate={event=>{
    const [path,anchor]=destination.split("#");
    if(!anchor||window.location.pathname!==path)return;
    const target=document.getElementById(anchor);
    if(!target)return;
    event.preventDefault();
    if(window.location.hash!=="#"+anchor)window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search+"#"+anchor);
    target.focus({preventScroll:true});
    target.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  }}><UiText text={destination.startsWith("/customer/orders")?"My orders":"View workspace orders"}/> →</Link>;
}

export function ActiveWorkPayment({order}:{order:ActiveWork}){
  return <>{!!order.paymentDuePaise&&order.paymentAudience&&<DeliveryPaymentPrompt orderId={order.id} duePaise={order.paymentDuePaise} audience={order.paymentAudience}/>}
   {order.pickupAvailable&&<KitchenPickupCode orderId={order.id}/>}
   {order.handoverCode&&<CustomerDeliveryCode code={order.handoverCode}/>}</>;
}
