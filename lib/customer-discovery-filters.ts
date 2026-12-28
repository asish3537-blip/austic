import {mealDisplaySubtotal} from "./meal-delivery-display";
import {subscriptionDayCount,MIN_SUBSCRIPTION_DAYS} from "./subscription-availability";
import type {CustomerKitchen} from "./customer-kitchen-types";
export type DiscoveryFilters={query:string;diet:string;savedOnly:boolean;period:string;cuisine:string;maxPrice:number;servings?:number;sort:string;mode:string;showPartialPlans?:boolean};
export function filterCustomerKitchens(kitchens:CustomerKitchen[],f:DiscoveryFilters){
 const query=f.query.trim().toLocaleLowerCase("en-IN");
 const result=kitchens.flatMap(k=>{
  if((f.savedOnly&&!k.isFavorite)||(f.cuisine&&k.cuisine!==f.cuisine))return [];
  const meals=k.meals.filter(m=>(f.mode==="once"?m.oneTimeOnly&&m.servings>0:f.mode!=="subscription"||!m.oneTimeOnly)&&(f.diet==="all"||(f.diet==="vegetarian"?m.category!=="NON_VEGETARIAN":m.category==="NON_VEGETARIAN"))&&(f.period==="ALL"||(m.mealPeriod??"LUNCH")===f.period)&&mealDisplaySubtotal(m.price,m.deliveryContribution)<=f.maxPrice&&m.servings>=(f.servings??0)&&[k.name,k.motherName,k.cuisine,k.locality,m.name,m.description??"",...m.components].join(" ").toLocaleLowerCase("en-IN").includes(query));
  if(!meals.length)return [];
  const visible=f.mode==="subscription"&&!f.showPartialPlans?meals.filter(m=>subscriptionDayCount(k.meals,m.mealPeriod??"LUNCH",f.servings??1)>=MIN_SUBSCRIPTION_DAYS):meals;
  return visible.length?[{...k,meals:visible}]:[];
 });
 return result.sort((a,b)=>f.sort==="price"?Math.min(...a.meals.map(m=>mealDisplaySubtotal(m.price,m.deliveryContribution)))-Math.min(...b.meals.map(m=>mealDisplaySubtotal(m.price,m.deliveryContribution))):f.sort==="rating"?b.rating-a.rating:(a.distanceKm??Infinity)-(b.distanceKm??Infinity)||b.rating-a.rating);
}
