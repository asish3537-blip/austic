import {courierCovers,type CourierArea} from "./courier-area";
import {fleetOfferAllows,kitchenOfferAllows} from "./kitchen-delivery-policy";

export const courierOfferTitles=["New upcoming delivery nearby","Nearby delivery ready for pickup"];
export function queueOfferMail(payment:string,accepted:Date|null,previous:boolean){
 return payment==="CAPTURED"&&!accepted&&!previous;
}
export function courierOfferEmailKey(userId:string,orderId:string){
 return "paustik-offer/"+userId+"/"+orderId;
}
type Rider=CourierArea&{id:string;fleetKitchenId:string|null};
type Order={kitchenId:string;ownFleet:boolean;paymentStatus:string;status:string;
 kitchen:{city:string;latitude:unknown;longitude:unknown};
 delivery:{agentId:string|null;acceptedAt:Date|null;kitchenOfferAgentId:string|null;kitchenOfferExpiresAt:Date|null}|null};
// Recheck before sending. The caller queries only current-day, non-bulk, real orders and approved active riders.
export function eligibleCourierOfferMail(order:Order,agent:Rider,declined:boolean,now=new Date()){
 if(declined||!agent.isAvailable||order.paymentStatus!=="CAPTURED"||
  order.delivery?.acceptedAt||!["CONFIRMED","PREPARING","READY_FOR_PICKUP"].includes(order.status))return false;
 if(order.delivery?.agentId)return order.delivery.agentId===agent.id&&
   (order.ownFleet?agent.fleetKitchenId===order.kitchenId:agent.fleetKitchenId===null);
 return fleetOfferAllows(order,agent,now)&&(!order.delivery||kitchenOfferAllows(order.delivery,agent.id,now))&&courierCovers(agent,order.kitchen);
}
