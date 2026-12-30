"use client";

import Link from "next/link";
import {UiDate,UiText} from "./ui-language";
import {useCallback,useState,useEffect} from "react";
import {useRouter} from "next/navigation";
import { DeliveryChimeControl, useDeliveryChime, useOfferRing, useIncomingRefresh } from "@/components/delivery-chime";

export function KitchenIncomingAlert({ orderId,summary }: { orderId?:string;summary?:{placed:string;slot:string;total:number;meals:string} }) {
  const [hidden,hide]=useState("");
  const router=useRouter();
  const refresh=useCallback(()=>router.refresh(),[router]);
  useIncomingRefresh(refresh);
  useEffect(()=>{window.addEventListener("paustik-kitchen-response",refresh);return()=>window.removeEventListener("paustik-kitchen-response",refresh);},[refresh]);
  const chime=useDeliveryChime("kitchen");
  useOfferRing(chime,orderId,undefined,"kitchen");
  return <>{summary&&orderId&&hidden!==orderId&&<aside role="status" className="pk-incoming-notice">
    <strong><UiText text="New order"/> · ₹{summary.total.toFixed(2)}</strong>
    <div>{summary.meals}</div>
    <small><UiText text="Order placed"/> · <UiDate value={summary.placed}/></small>
    <strong><UiText text="Delivery"/> · <UiDate value={summary.slot}/> IST</strong>
    <Link className="button" onClick={()=>hide(orderId)} href={"/mother/dashboard#order-"+orderId}><UiText text="Accept order"/> / <UiText text="Decline"/> →</Link>
    <button type="button" className="plain-button" onClick={()=>hide(orderId)}><UiText text="Close"/></button>
  </aside>}<div className="kitchen-incoming-sound"><DeliveryChimeControl chime={chime}/></div></>;
}
