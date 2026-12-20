"use client";

import {OrderStrip} from "./order-strip";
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
  return <OrderStrip floating panel={<DeliveryChimeControl chime={chime}/>} rows={[order,...initialOrders.filter(item=>item.id!==order.id)].map(item=>({
    id:item.id,title:item.items.join(", "),detail:item.customer,time:item.scheduledFor,
    status:item.status==="ORDER_PLACED"?"New order":item.status==="CONFIRMED"?"Order accepted":item.status==="PREPARING"?"Preparing order":"Ready for pickup",
    action:<a href={"/mother/dashboard#order-"+item.id}><UiText text="View order"/> →</a>
  }))}>
    {incoming&&<button className="mother-incoming-accept" type="button" disabled={busy} onClick={()=>void acceptOrder()}><UiText text={busy?"Accepting…":"Accept order"}/></button>}
    {message&&<small role="status">{message}</small>}
  </OrderStrip>;
}
