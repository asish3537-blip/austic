import { normalizePhoneNumber } from "./phone-number";

export const privateContactConsentKind = "PRIVATE_CONTACT_CONSENT";

export function deliveryPhone(raw?: string | null) {
  const number = raw && normalizePhoneNumber(raw);
  return number && /^\+91[1-9]\d{9}$/.test(number) && !/^\+91(\d)\1{9}$/.test(number) ? number : null;
}

export function activeOrder(status: string) {
  return ["CONFIRMED","ASSIGNED_TO_MOTHER","PREPARING","READY_FOR_PICKUP","DELIVERY_ASSIGNED","PICKED_UP","OUT_FOR_DELIVERY"].includes(status);
}

type Partner = {
  id: string; name: string; phone: string | null; deliveryPhone?:string|null; status: string;
  addresses: {recipientName: string; phone: string}[];
};
type Order = {
  status: string; customerId: string;
  address: {userId: string; phone: string};
  mother: {user: Partner};
  delivery: {status: string; agent: {user: Partner} | null} | null;
};

function partnerPhone(user?: Partner) {
  if (user?.status !== "ACTIVE") return null;
  const address = user.addresses[0];
  return deliveryPhone(user.deliveryPhone) ?? deliveryPhone(user.phone) ?? (address?.recipientName.trim().toLowerCase() === user.name.trim().toLowerCase()
    ? deliveryPhone(address.phone) : null);
}

export function orderCallParticipants(order: Order) {
  if (!activeOrder(order.status) || order.address.userId !== order.customerId) return [];
  const delivery = order.delivery;
  if (delivery && ["CANCELLED","FAILED","DELIVERED"].includes(delivery.status)) return [];
  const rider = delivery && ["ACCEPTED","GOING_TO_PICKUP","PICKED_UP","OUT_FOR_DELIVERY"].includes(delivery.status)
    ? delivery.agent?.user : undefined;
  const kitchen = order.mother.user;
  return [
    {id: order.customerId, role: "CUSTOMER", label: "Call recipient", phone: deliveryPhone(order.address.phone)},
    {id: kitchen.id, role: "MOTHER", label: "Call kitchen", phone: partnerPhone(kitchen)},
    {id: rider?.id, role: "DELIVERY_AGENT", label: "Call rider", phone: partnerPhone(rider)},
  ];
}

export function orderContacts(order: Order, viewer: {id: string; role: string}) {
  const people = orderCallParticipants(order);
  if (!people.some(p => p.role === viewer.role && p.id === viewer.id)) return [];
  return people.flatMap(p => p.phone && p.id !== viewer.id ? [{label:p.label,phone:p.phone}] : []);
}
