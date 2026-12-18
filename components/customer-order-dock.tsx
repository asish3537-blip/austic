"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { UiText } from "@/components/ui-language";

type ActiveOrder = {
  id: string; orderNumber: string; status: string; scheduledFor: string;
  kitchen: { name: string }; items: { mealName: string; quantity: number }[];
  productRequest: { id: string } | null;
  delivery: { status: string } | null;
};

function orderStatus(order: ActiveOrder) {
  const status = order.delivery?.status;
  if (status === "PICKED_UP" || status === "OUT_FOR_DELIVERY" || status === "GOING_TO_PICKUP") return "Your order is with the delivery partner";
  if (status === "DELIVERED" || order.status === "DELIVERED") return "Delivered successfully";
  if (status === "FAILED" || order.status === "FAILED") return "Delivery needs attention";
  if (status === "ACCEPTED") return "Delivery partner accepted your order";
  if (order.status === "ORDER_PLACED") return "Order received by the kitchen";
  if (order.status === "CONFIRMED") return "Kitchen confirmed your order";
  if (order.status === "ASSIGNED_TO_MOTHER") return "Kitchen is reviewing your order";
  if (order.status === "PREPARING") return "Your meal is being prepared";
  if (order.status === "READY_FOR_PICKUP") return "Ready for pickup";
  if (order.status === "DELIVERY_ASSIGNED") return "Delivery partner is being assigned";
  if (order.status === "PICKED_UP" || order.status === "OUT_FOR_DELIVERY") return "Your order is on its way";
  return order.status.toLowerCase().replaceAll("_", " ");
}

export function CustomerOrderDock({ initialOrders, customerName }: { initialOrders: ActiveOrder[]; customerName: string }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const active = initialOrders.filter(order => !["DELIVERED", "CANCELLED", "FAILED"].includes(order.status));

  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") router.refresh(); };
    const timer = window.setInterval(refresh, 12000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [active.length, router]);

  if (!active.length) return null;
  const orderLink = (order: ActiveOrder) => (order.productRequest ? "/customer/purchases#order-" : "/customer/orders#order-") + order.id;
  return <div className="customer-order-dock">
    <button className="customer-order-dock-trigger" type="button" aria-expanded={open} onClick={() => setOpen(value => !value)}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5.5h16v15H4zM8 3v5m8-5v5M4 10h16"/><path d="M8 14h3m2 0h3m-8 3h3"/></svg>
      <span className="customer-order-dock-current"><small><UiText text="Order updates"/> · {active.length}</small><strong><UiText text="Hello"/> {customerName},</strong><span><UiText text={orderStatus(active[0])}/></span><span>{active[0].kitchen.name} · {new Date(active[0].scheduledFor).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" })} IST</span></span>
      {active.length > 1 && <b>{active.length}</b>}
    </button>
    {open && <section className="customer-order-dock-panel" aria-label="Active order updates">
      <header><strong><UiText text="Your active orders"/> · {active.length}</strong><button type="button" onClick={() => setOpen(false)} aria-label="Close order updates">×</button></header>
      <ol>{active.map((order, index) => <li key={order.id}>
        <span className="customer-order-dock-number">{index + 1}</span>
        <div><strong>{order.kitchen.name}</strong><span>{order.items.map(item => `${item.quantity} × ${item.mealName}`).join(", ")}</span><small><UiText text={orderStatus(order)}/> · {new Date(order.scheduledFor).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" })} IST</small></div>
        <Link href={orderLink(order)}><UiText text="View details"/> →</Link>
      </li>)}</ol>
      <Link className="customer-order-dock-all" href="/customer/orders"><UiText text="All orders & history"/> →</Link>
    </section>}
  </div>;
}

