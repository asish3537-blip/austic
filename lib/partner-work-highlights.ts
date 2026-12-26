/** Work highlights are derived from the already-authorized workspace response. */
type KitchenOrder = {
  id:string; orderNumber:string; status:string; items:string[]; scheduledFor:string; customer:string;
};
type RiderJob = {
  deliveryId:string; orderNumber:string; deliveryStatus:string; orderStatus:string;
  items:string[]; scheduledFor:string;
};
export type PartnerHighlight = {
  id:string; reference:string; status:string; items:string[]; scheduledFor:string; customer?:string;
  href:string; action:string;
};

const terminal = new Set(["DELIVERED","CANCELLED","FAILED"]);
const kitchenPriority:Record<string,number> = {
  ORDER_PLACED:0,READY_FOR_PICKUP:1,PREPARING:2,DELIVERY_ASSIGNED:3,CONFIRMED:4,
};
const riderPriority:Record<string,number> = {
  OUT_FOR_DELIVERY:0,PICKED_UP:1,GOING_TO_PICKUP:2,ACCEPTED:3,ASSIGNED:4,
};
const chronological = (a:{scheduledFor:string},b:{scheduledFor:string}) =>
  a.scheduledFor.localeCompare(b.scheduledFor);
const statusLabel = (status:string) => status.toLowerCase().replaceAll("_"," ");

export function kitchenWorkHighlights(orders:KitchenOrder[]):PartnerHighlight[] {
  return orders.filter(o=>!terminal.has(o.status)).sort((a,b)=>
    chronological(a,b)||(kitchenPriority[a.status]??5)-(kitchenPriority[b.status]??5)
  ).slice(0,5).map(o=>({
    id:o.id,reference:o.orderNumber,status:statusLabel(o.status),items:o.items,
    customer:o.customer,scheduledFor:o.scheduledFor,href:"#order-"+o.id,action:"View order",
  }));
}

export function riderWorkHighlights(assigned:RiderJob[],planned:RiderJob[]):PartnerHighlight[] {
  const active=assigned.filter(j=>!terminal.has(j.deliveryStatus)&&!terminal.has(j.orderStatus))
    .sort((a,b)=>(riderPriority[a.deliveryStatus]??5)-(riderPriority[b.deliveryStatus]??5)||chronological(a,b));
  const scheduled=planned.filter(j=>!terminal.has(j.deliveryStatus)&&!terminal.has(j.orderStatus)).sort(chronological);
  const seen=new Set<string>();
  return [...active,...scheduled].filter(j=>{
    if(seen.has(j.deliveryId))return false;
    seen.add(j.deliveryId);return true;
  }).slice(0,5).map(j=>({
    id:j.deliveryId,reference:j.orderNumber,status:j.deliveryStatus==="PLANNED"?"Delivery scheduled":statusLabel(j.deliveryStatus),
    items:j.items,scheduledFor:j.scheduledFor,href:"#job-"+j.deliveryId,action:"View details",
  }));
}
