"use client";

import {useCallback} from "react";
import {useRouter} from "next/navigation";
import { DeliveryChimeControl, useDeliveryChime, useOfferRing, useIncomingRefresh } from "@/components/delivery-chime";

export function KitchenIncomingAlert({ orderId }: { orderId?:string }) {
  const router=useRouter();
  const refresh=useCallback(()=>router.refresh(),[router]);
  useIncomingRefresh(refresh);
  const chime=useDeliveryChime("kitchen");
  useOfferRing(chime,orderId,undefined,"kitchen");
  return <div className="kitchen-incoming-sound"><DeliveryChimeControl chime={chime}/></div>;
}
