"use client";

import {OrderStrip} from "./order-strip";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { UiText } from "@/components/ui-language";
import { MEAL_DELIVERY_REMINDER_MINUTES } from "@/lib/service-windows";

type ActiveOrder = {
  id: string; orderNumber: string; status: string; scheduledFor: string;
  paymentStatus: string; cashDue: boolean;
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

export function CustomerOrderDock({ initialOrders }: { initialOrders: ActiveOrder[] }) {

  const router = useRouter();
  const [checkedAt,setCheckedAt]=useState(0);
  const active = initialOrders.filter(order => !["DELIVERED", "CANCELLED", "FAILED"].includes(order.status));

  useEffect(() => {
    if (!active.length) return;
    const refresh = () => { if (document.visibilityState === "visible") { setCheckedAt(Date.now()); router.refresh(); } };
    const clock = window.setTimeout(() => setCheckedAt(Date.now()),0);
    const timer = window.setInterval(refresh, 12000);
    window.addEventListener("focus", refresh);
    return () => { window.clearTimeout(clock); window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [active.length, router]);

  if (!active.length) return null;
  const orderLink = (order: ActiveOrder) => (order.productRequest ? "/customer/purchases#order-" : "/customer/orders#order-") + order.id;
  return <OrderStrip floating olderOrdersHref="/customer/orders?history=1#order-history" rows={active.map(order=>{
    const pending=order.paymentStatus==="PENDING";
    const minutesUntil=(Date.parse(order.scheduledFor)-checkedAt)/60_000;
    const soon=minutesUntil>0&&minutesUntil<=MEAL_DELIVERY_REMINDER_MINUTES;
    return {
    id:order.id,orderNumber:order.orderNumber,status:orderStatus(order),time:order.scheduledFor,title:order.kitchen.name,
    detail:order.items.map(i=>i.quantity+" × "+i.mealName).join(", "),
    notice:pending?(order.cashDue?"Cash due at delivery":"Payment still due"):soon?"Meal delivery reminder":undefined,
    action:<Link href={orderLink(order)}><UiText text={pending&&!order.cashDue?"Pay & track":"View details"}/> →</Link>
  }})}/>;
}
