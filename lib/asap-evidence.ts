import {createHmac, timingSafeEqual} from "node:crypto";

type Shipment = {id:string; handoverNonce:string; status:string; updatedAt:Date};

// A separate, read-only capability. Neither handover code is part of this link.
export function photoKey(row:Shipment, now=Date.now()) {
  if (!["ACCEPTED","PICKED_UP","DELIVERED"].includes(row.status)) return null;
  if (row.status === "DELIVERED" && now >= row.updatedAt.getTime()+86400000) return null;
  return createHmac("sha256",row.handoverNonce).update("asap:photos:"+row.id).digest("hex");
}

export function acceptsPhotoKey(row:Shipment, key:string, now=Date.now()) {
  const expected=photoKey(row,now);
  return !!expected && /^[a-f0-9]{64}$/.test(key) &&
    timingSafeEqual(Buffer.from(expected),Buffer.from(key));
}
