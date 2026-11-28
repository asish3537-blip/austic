"use client";

import { UiText, useUiLanguage } from "@/components/ui-language";
import { orderSupportLinks } from "@/lib/order-actions";

export function OrderActions({ orderNumber, repeatHref, productsOnly = false }: { orderNumber: string; repeatHref: string; productsOnly?: boolean }) {
  const { t } = useUiLanguage();
  const support = orderSupportLinks(orderNumber, t);
  return <div className="order-next-actions">
    <a className="button button-small button-secondary" href={repeatHref}><UiText text={productsOnly ? "Browse current products" : "Order again"}/></a>
    {!productsOnly && <p><UiText text="Review current price, menu dates and availability before confirming. Your previous order will not be copied automatically."/></p>}
    <details>
      <summary><UiText text="Get help with this order"/></summary>
      <p>{orderNumber}</p>
      <p><UiText text="Your order number is included. Add your question before sending."/></p>
      <a href={support.email}><UiText text="Email support"/></a><span aria-hidden="true"> · </span>
      <a href={support.whatsapp} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"><UiText text="Chat on WhatsApp"/> ↗</a>
    </details>
  </div>;
}
