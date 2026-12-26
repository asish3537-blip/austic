import {distanceFare,sharedMealSnapshot} from "./delivery-fares";
import {splitFood} from "./settlement";

export type MealPriceSource={price:unknown;kitchenNet?:unknown};
function basePaise(meal:MealPriceSource){
 const base=Math.round(Number(meal.kitchenNet??meal.price)*100);
 if(!Number.isSafeInteger(base)||base<=0)throw Error("Invalid meal base");
 return base;
}
// Whole-rupee ceiling per serving. The card, cart and invoice share the same unit amount.
export function mealUnit(meal:MealPriceSource){
 const base=basePaise(meal);
 return (base+Math.ceil(base/2000)*100)/100;
}
export function mealCharges(meal:MealPriceSource,quantity:number){
 if(!Number.isSafeInteger(quantity)||quantity<1)throw Error("Invalid servings");
 const base=basePaise(meal);
 const parts=splitFood(base*quantity/100);
 const commission=meal.kitchenNet==null?parts.kitchenCommissionPaise:0;
 return {includedCustomerFeePaise:Math.ceil(base/2000)*100*quantity,
  kitchenPlatformFeePaise:parts.platformFeePaise,foodCommissionPaise:commission,
  kitchenNetPaise:base*quantity-commission-parts.platformFeePaise,
  kitchenCommissionPaise:commission+parts.platformFeePaise};
}
export function billedMeal(meal:MealPriceSource,quantity:number,km:number,charged:number){
 const parts=mealCharges(meal,quantity);
 return {...parts,...sharedMealSnapshot(parts,km,charged),platformFeePaise:0,mealBillingVersion:2};
}
export function withFirstDelivery<T extends {price:number;deliveryShare?:number;freeFirst?:boolean}>(meal:T,quantity:number,first=true){
 return first&&meal.freeFirst&&meal.deliveryShare!=null&&Math.round(meal.price*100)*quantity<20000
   ? {...meal,deliveryShare:0}:meal;
}
export function menuTotal(meal:{price:number;deliveryShare?:number},quantity=1){
 return (Math.round(meal.price*100)*quantity+Math.round((meal.deliveryShare??0)*100))/100;
}
export function menuShare(meters:number,free=false){return free?0:distanceFare(meters)/2}
export function bookedFees(value:unknown){
 const fee=value as Record<string,unknown>|null;
 if(fee?.mealBillingVersion!==2)return null;
 const customer=Number(fee.includedCustomerFeePaise),kitchen=Number(fee.kitchenPlatformFeePaise),commission=Number(fee.foodCommissionPaise);
 if(![customer,kitchen,commission].every(x=>Number.isSafeInteger(x)&&x>=0))throw Error("Invalid meal fees");
 return {customer,kitchen,commission,total:customer+kitchen+commission};
}
