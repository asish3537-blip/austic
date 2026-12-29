import {deliverySavingsFunding,DELIVERY_VALUE_PRICING_VERSION,type DeliveryValueDiscount} from "./delivery-value-discount";
import {distanceFare,sharedMealSnapshot} from "./delivery-fares";
export const MIN_KITCHEN_DELIVERY_PAISE=900;
export const MAX_KITCHEN_DELIVERY_PAISE=20000;
export const PREFERRED_OFFER_MINUTES=5;
export function validKitchenFee(value:unknown):value is number|null {
  return value===null || typeof value==="number"&&Number.isSafeInteger(value)&&(value===0||value>=MIN_KITCHEN_DELIVERY_PAISE)&&value<=MAX_KITCHEN_DELIVERY_PAISE;
}
export function kitchenFeeInput(fee:number|null|undefined) {
  if(fee==null)return {};
  if(!validKitchenFee(fee))throw Error("Invalid kitchen delivery fee");
  return {kitchenDeliveryFeePaise:fee};
}
export function kitchenDeliverySnapshot(base:{kitchenNetPaise?:number;kitchenCommissionPaise?:number},km:number,customerCharge:number,flatFeePaise:number|null|undefined,product=false){
  if(flatFeePaise==null)return product?base:sharedMealSnapshot(base,km,customerCharge);
  if(!validKitchenFee(flatFeePaise))throw Error("Invalid kitchen delivery fee");
  const reserve=distanceFare(km*1000)*100;
  const subsidy=Math.max(0,reserve-flatFeePaise),surplus=Math.max(0,flatFeePaise-reserve);
  const net=base.kitchenNetPaise??0;
  if(net<=subsidy)throw Error("Insufficient kitchen share for delivery");
  return {...base,kitchenNetPaise:net-subsidy+surplus,kitchenCommissionPaise:(base.kitchenCommissionPaise??0)+subsidy,
    kitchenDeliveryPaise:subsidy,customerDeliveryPaise:Math.round(customerCharge*100),configuredDeliveryFeePaise:flatFeePaise,deliveryReservePaise:reserve,fareVersion:2,deliveryFeeMethod:"KITCHEN_FLAT_V1"};
}
export function preferredOfferOpen(offer:{status:string;acceptedAt:Date|null;agentId:string|null;kitchenOfferAgentId:string|null;kitchenOfferExpiresAt:Date|null},now=new Date()){
  return offer.status==="ASSIGNED"&&offer.acceptedAt===null&&offer.agentId===null&&!!offer.kitchenOfferAgentId&&!!offer.kitchenOfferExpiresAt&&offer.kitchenOfferExpiresAt>now;
}

export function kitchenOfferAllows(offer:{kitchenOfferAgentId:string|null;kitchenOfferExpiresAt:Date|null},agentId:string,now=new Date()){
 return !offer.kitchenOfferAgentId||!offer.kitchenOfferExpiresAt||offer.kitchenOfferExpiresAt<=now||offer.kitchenOfferAgentId===agentId;
}

export function configuredKitchenFee(settings:{deliveryFeePaise:number|null;deliveryPerKmPaise?:number|null},km:number){
 const base=settings.deliveryFeePaise,rate=settings.deliveryPerKmPaise;
 if(!validKitchenFee(base)||!Number.isFinite(km)||km<0)throw Error("Invalid kitchen fee or distance");
 if(rate==null)return base;
 if(base==null||base<MIN_KITCHEN_DELIVERY_PAISE||!Number.isSafeInteger(rate)||rate<1||rate>MAX_KITCHEN_DELIVERY_PAISE)throw Error("Invalid distance fee");
 return Math.min(MAX_KITCHEN_DELIVERY_PAISE,base+Math.round(km*rate));
}
// Kitchen fleet orders can only be offered by the owner, even after an offer expires.
export function fleetOfferAllows(order:{ownFleet:boolean;kitchenId:string;delivery?:{kitchenOfferAgentId:string|null;kitchenOfferExpiresAt:Date|null}|null},agent:{id:string;fleetKitchenId:string|null},now=new Date()){
 if(order.ownFleet)return agent.fleetKitchenId===order.kitchenId&&order.delivery?.kitchenOfferAgentId===agent.id&&!!order.delivery.kitchenOfferExpiresAt&&order.delivery.kitchenOfferExpiresAt>now;
 return agent.fleetKitchenId===null;
}
export function fleetPickupAllowed(kitchen:{id?:string;ownFleet?:boolean},agent:{fleetKitchenId:string|null}){
 return kitchen.ownFleet===true?agent.fleetKitchenId===kitchen.id:agent.fleetKitchenId===null;
}

// Applies the promotion exactly once to an unadjusted kitchen settlement.
// Rider reserve, base kitchen delivery contribution and actual customer charge stay distinct.
export function promotionalKitchenSnapshot(base:{kitchenNetPaise?:number;kitchenCommissionPaise?:number},km:number,customerCharge:number,flatFeePaise:number|null|undefined,product:boolean,saving:DeliveryValueDiscount){
 const effectiveFlat=product||flatFeePaise==null?flatFeePaise:Math.min(flatFeePaise,saving.capSavingPaise+saving.cappedDeliveryPaise);
 const normal=kitchenDeliverySnapshot(base,km,customerCharge,effectiveFlat,product);
 const {kitchenPaise,paustikPaise}=deliverySavingsFunding(saving);
 const net=normal.kitchenNetPaise??0;
 if(net<=kitchenPaise)throw Error("Insufficient kitchen share for delivery");
 return {...normal,kitchenNetPaise:net-kitchenPaise,kitchenCommissionPaise:(normal.kitchenCommissionPaise??0)+kitchenPaise,
   customerDeliveryPaise:Math.round(customerCharge*100),deliveryValuePricingVersion:DELIVERY_VALUE_PRICING_VERSION,
   deliveryValueDiscountPercent:saving.discountPercent,deliveryValueBasisPaise:saving.foodBasisPaise,deliveryCapSavingPaise:saving.capSavingPaise,
   deliveryValueSavingPaise:saving.discountPaise,deliveryPromoKitchenPaise:kitchenPaise,deliveryPromoPaustikPaise:paustikPaise};
}
