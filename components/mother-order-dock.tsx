"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DeliveryChimeControl, useDeliveryChime, useOfferRing } from "@/components/delivery-chime";
import { UiText } from "@/components/ui-language";

type IncomingOrder = { id: string; customer: string; items: string[]; scheduledFor: string; status: string };

export function MotherOrderDock({ initialOrders }: { initialOrders: IncomingOrder[] }) {
  const router = useRouter();
  const chime = useDeliveryChime("kitchen");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const order = initialOrders.find(item => item.status === "ORDER_PLACED") ?? initialOrders[0];
  const incoming = initialOrders.find(item => item.status === "ORDER_PLACED");
  useOfferRing(chime, incoming?.id, undefined, "kitchen");

  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") router.refresh(); };
    const timer = window.setInterval(refresh, 10000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [initialOrders.length, router]);

  if (!order) return null;
  async function acceptOrder() {
    if (!incoming || busy) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/mother/orders/${incoming.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "CONFIRMED" }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "This order could not be accepted. Refresh and review its payment status.");
      setMessage("Order accepted");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "This order could not be accepted.");
    } finally { setBusy(false); }
  }
  const status = order.status === "ORDER_PLACED" ? "New order" : order.status === "CONFIRMED" ? "Order accepted" : order.status === "PREPARING" ? "Preparing order" : "Ready for pickup";
  return <aside className="mother-incoming-popup" role="alert" aria-live="assertive">
    <span className="mother-incoming-pulse" aria-hidden="true">●</span>
    <div><strong><UiText text={status}/>{initialOrders.length > 1 && ` · ${initialOrders.length}`}</strong><span>{order.customer} · {order.items.join(", ")}</span><small><UiText text="Scheduled for"/> {new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" }).format(new Date(order.scheduledFor))} IST · <UiText text={status}/></small>{message&&<small role="status">{message}</small>}</div>
    {incoming ? <button className="mother-incoming-accept" type="button" disabled={busy} onClick={() => void acceptOrder()}>{busy ? "Accepting…" : <><UiText text="Accept order"/> →</>}</button> : <a href="/mother/dashboard#incoming-orders"><UiText text="View order"/> →</a>}
    <div className="mother-incoming-sound"><DeliveryChimeControl chime={chime}/></div>
  </aside>;
}

