// Customer discovery only counts real, bookable regular menus on distinct dates.
export const SUBSCRIPTION_PRESETS = [3, 5, 7] as const;
export const MIN_SUBSCRIPTION_DAYS = SUBSCRIPTION_PRESETS[0];
type MealDay = {serviceDate:string; mealPeriod?:string; oneTimeOnly?:boolean; servings:number};
export function subscriptionDayCount(meals:readonly MealDay[],period:string,quantity=1){
 return new Set(meals.filter(m=>!m.oneTimeOnly&&(m.mealPeriod??"LUNCH")===period&&m.servings>=quantity).map(m=>m.serviceDate)).size;
}
export function subscriptionPresets(meals:readonly MealDay[],period:string,quantity=1){
 const count=subscriptionDayCount(meals,period,quantity);
 return SUBSCRIPTION_PRESETS.filter(n=>n<=count);
}
