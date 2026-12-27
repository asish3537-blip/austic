import { deliveryPoint, withinCustomerDeliveryArea, type DeliveryPoint } from "./customer-service-area";
import { locatePostcode } from "./postcode-location";
import { isPracticeDeliveryAddress } from "./practice-delivery-address";

type Point = NonNullable<ReturnType<typeof deliveryPoint>>;
type Address = DeliveryPoint & { locality:string; pinCode:string };
export type DiscoveryLocation = {point:Point;basis:"saved_pin"|"postcode_estimate"};

// Estimates are catalogue-only. Never write them to the customer's address or
// use them for quotes, payment, order creation, routing, or handovers.
export async function customerDiscoveryLocation(address:Address|null|undefined,lookup=locatePostcode):Promise<DiscoveryLocation|null>{
 if(!address||isPracticeDeliveryAddress(address))return null;
 const exact=deliveryPoint(address);
 if(exact)return {point:exact,basis:"saved_pin"};
 const point=await lookup(address.pinCode.trim());
 return point?{point,basis:"postcode_estimate"}:null;
}

export function catalogueDeliveryEligibility(location:DiscoveryLocation|null,kitchen:DeliveryPoint){
 const inRange=Boolean(location&&withinCustomerDeliveryArea(location.point,kitchen));
 return {canDeliver:inRange&&location?.basis==="saved_pin",postcodeEligible:inRange&&location?.basis==="postcode_estimate"};
}
