import {distanceFare,sharedMealSnapshot} from "./delivery-fares";
export const MAX_KITCHEN_DELIVERY_PAISE=20000;
export const PREFERRED_OFFER_MINUTES=5;
export function validKitchenFee(value:unknown):value is number|null {
  return value===null || typeof value==="number"&&Number.isSafeInteger(value)&&value>=0&&value<=MAX_KITCHEN_DELIVERY_PAISE;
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
