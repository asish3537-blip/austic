"use client";
import Link from "next/link";
import type { MouseEvent } from "react";
import type { ActiveWork } from "@/lib/active-work";
import { UiDate, UiText } from "@/components/ui-language";

export function NotificationActiveWork({orders, href, onOpen}:{orders:ActiveWork[];href:string;onOpen?: (event:MouseEvent<HTMLAnchorElement>,order:ActiveWork)=>void}) {
  return <>
    {orders.length ? <ul>
      {orders.map(order=><li key={order.id}>
        <Link className="notification-open-item" prefetch={false} href={order.href} onClick={event=>onOpen?.(event,order)}>
          <span className="notification-entry-copy">
            <strong><UiText text={order.title}/></strong>
            {order.detail&&<p>{order.detail}</p>}
            <p><UiText text={order.status.toLowerCase().replaceAll("_"," ")}/>{order.paymentStatus&&<> · <UiText text={order.paymentStatus==="Cash due at delivery"?order.paymentStatus:order.paymentStatus.toLowerCase().replaceAll("_"," ")}/></>}</p>
            {order.scheduledFor&&<time dateTime={order.scheduledFor}>
              <UiText text="Scheduled"/> · <UiDate value={order.scheduledFor}/> <UiText text="IST"/>
            </time>}
          </span>
          <span className="notification-details"><UiText text="See details"/> <span aria-hidden="true">›</span></span>
        </Link>
      </li>)}
    </ul> : <p className="notification-empty"><UiText text="No active orders"/></p>}
    <footer className="notification-feed-footer"><Link href={href==="/customer/orders"?"/customer/orders#order-history":href}><UiText text="View workspace orders"/> →</Link></footer>
  </>;
}
