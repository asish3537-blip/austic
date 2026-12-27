import type {AsapShipment, Prisma} from "@/app/generated/prisma/client";
import {businessSlot,businessConflict} from "./asap-business";
import {courierCoversTrip} from "./courier-area";
import {ASAP_CARRYING_STATES} from "./asap-rules";
import {ACTIVE_DELIVERY_STATES} from "./dispatch-rules";
import {indiaSchoolDate} from "./scoofoo-rules";

const pickupPin=(shipment:AsapShipment)=>({city:"",latitude:shipment.pickupLatitude,longitude:shipment.pickupLongitude});
export async function notifyOffer(tx: Prisma.TransactionClient, shipment: AsapShipment) {
  const slot=businessSlot();
  if(shipment.businessFeePaise && !slot)return;
  const agents = await tx.deliveryAgentProfile.findMany({
    where: {...(shipment.businessFeePaise && slot?{[slot]:true}:{}),verificationStatus: "APPROVED", isAvailable: true, user: {status: "ACTIVE"},
      vehicleType: {in:["Motorcycle", "Scooter", "Bike", "Motorbike"], mode: "insensitive"},
      serviceLatitude: {not:null}, serviceLongitude:{not:null},
      asapShipments:{none:{status:{in:ASAP_CARRYING_STATES}}},
      deliveries:{none:{OR:[{status:{in:[...ACTIVE_DELIVERY_STATES]}},...(shipment.businessFeePaise?[businessConflict()]:[])]}}},
    take: 100
  });
  const nearby=agents.filter(agent => !shipment.declinedBy.includes(agent.id)&&courierCoversTrip(agent, pickupPin(shipment),{latitude:shipment.dropoffLatitude,longitude:shipment.dropoffLongitude}));
  const occupied=shipment.businessFeePaise?await tx.scoofooBooking.findMany({where:{courierId:{in:nearby.map(a=>a.id)},serviceDate:{lte:indiaSchoolDate()},status:{in:["CONFIRMED","READY","PICKED_UP","AT_SCHOOL","EXCEPTION"]}},select:{courierId:true}}):[];
  const recipients=nearby.filter(a=>!occupied.some(o=>o.courierId===a.id));
  if (!recipients.length) return;
  await tx.notification.createMany({data: recipients.map(agent => ({
    userId: agent.userId, kind: "DELIVERY", entityId: shipment.id, title: "ASAP delivery offer",
    body: "A nearby request is available. Open ASAP Delivery to review the offer."
  }))});
}
