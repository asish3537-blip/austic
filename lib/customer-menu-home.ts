import type {CustomerKitchen,KitchenMeal} from "./customer-kitchen-types";

// One-time portions share a catalogue with multi-day plans. Filter before grouping by dish.
export function visibleOnMenuDay(meal:Pick<KitchenMeal,"oneTimeOnly"|"serviceDate">,day:string){
  return !meal.oneTimeOnly || meal.serviceDate===day;
}

export function cuisineRegion(cuisine:string){
  return cuisine.split("·",1)[0].trim();
}

export function canBrowseOrder(kitchen:CustomerKitchen,hasPin:boolean){
  return hasPin ? kitchen.canDeliver===true : kitchen.postcodeEligible===true;
}

export function homeMealRows(kitchens:CustomerKitchen[],hasPin:boolean,sort="nearest"){
  // Show the next published occurrence of each dish/type/period. Users can select
  // other dates on the kitchen's full menu; do not invent stock or random prices.
  const rows:{kitchen:CustomerKitchen;meal:KitchenMeal}[]=[];
  for(const kitchen of kitchens){
    const seen=new Set<string>();
    const sorted=[...kitchen.meals].sort((a,b)=>a.serviceDate.localeCompare(b.serviceDate)||a.deliveryTime.localeCompare(b.deliveryTime));
    for(const meal of sorted){
      const key=[meal.name,meal.mealPeriod??"LUNCH",Boolean(meal.oneTimeOnly),meal.price].join("|");
      if(seen.has(key)||meal.servings<1||!meal.menuId)continue;
      seen.add(key); rows.push({kitchen,meal});
    }
  }
  return rows.sort((a,b)=>Number(canBrowseOrder(b.kitchen,hasPin))-Number(canBrowseOrder(a.kitchen,hasPin))||
    (sort==="price"?a.meal.price-b.meal.price:sort==="rating"?b.kitchen.rating-a.kitchen.rating:(a.kitchen.distanceKm??Infinity)-(b.kitchen.distanceKm??Infinity)||0)||
    a.meal.serviceDate.localeCompare(b.meal.serviceDate)||a.meal.deliveryTime.localeCompare(b.meal.deliveryTime));
}
