"use client";

import { DeliveryChimeControl, useDeliveryChime, useOfferRing } from "@/components/delivery-chime";

export function KitchenIncomingAlert({ orderId }: { orderId?:string }) {
  const chime=useDeliveryChime("kitchen");
  useOfferRing(chime,orderId,undefined,"kitchen");
  return orderId?<div className="kitchen-incoming-sound"><DeliveryChimeControl chime={chime}/></div>:null;
}
