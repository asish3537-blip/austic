"use client";

import {OrderStrip} from "./order-strip";
import Link from "next/link";
import { useEffect } from "react";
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
  if (status === "PICKED_UP" || status === "OUT_FOR_DELIVERY") return "Your order is with the delivery partner";
  if (status === "DELIVERED" || order.status === "DELIVERED") return "Delivered successfully";
  if (status === "FAILED" || order.status === "FAILED") return "Delivery needs attention";
  if (status === "GOING_TO_PICKUP") return "Heading to pickup";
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

export function CustomerOrderDock({ initialOrders }: { initialOrders: ActiveOrder[]; customerName: string }) {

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
  return <OrderStrip rows={active.map(order=>({
    id:order.id,status:orderStatus(order),time:order.scheduledFor,title:order.kitchen.name,
    detail:order.items.map(i=>i.quantity+" × "+i.mealName).join(", "),
    action:<Link href={orderLink(order)}><UiText text="View details"/> →</Link>
  }))}/>;
}
