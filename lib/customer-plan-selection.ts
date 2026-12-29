import { MEAL_PLAN_DAILY_DELIVERY_CAP_PAISE } from "@/lib/delivery-value-discount";

export type PlanMenu = { mealPeriod?:string; menuId: string; mealId?: string; name: string; serviceDate: string; price: number; deliveryEstimate?:number; deliveryContribution?:number; servings: number; category?: string; components?: string[]; description?: string | null; ingredients?: string[]; allergens?: string[]; deliveryTime?: string };

export function groupPlanMenus(menus: PlanMenu[]) {
  const groups = new Map<string, PlanMenu[]>();
  for (const menu of menus) groups.set(menu.serviceDate, [...(groups.get(menu.serviceDate) ?? []), menu]);
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
}

export function selectedPlanMenus(menus: PlanMenu[], selected: string[], quantity: number) {
  const selectedIds = new Set(selected);
  return groupPlanMenus(menus).flatMap(([, options]) => {
    const choice = options.find((menu) => selectedIds.has(menu.menuId) && menu.servings >= quantity);
    return choice ? [choice] : [];
  }).slice(0, 7);
}

export function togglePlanMenu(menus: PlanMenu[], selected: string[], choice: PlanMenu) {
  const existing = selected.filter((id) => menus.find((menu) => menu.menuId === id)?.serviceDate !== choice.serviceDate);
  if (selected.includes(choice.menuId)) return existing;
  if (existing.length >= 7) return selected;
  return [...existing, choice.menuId];
}

export function planTotals(menus: PlanMenu[], quantity: number) {
  const meals = menus.reduce((sum, menu) => sum + menu.price * quantity, 0);
  const delivery = menus.reduce((sum,menu)=>sum+Math.min(MEAL_PLAN_DAILY_DELIVERY_CAP_PAISE,Math.round((menu.deliveryEstimate??MEAL_PLAN_DAILY_DELIVERY_CAP_PAISE/100)*100)),0)/100;
  return { meals, delivery, total: meals + delivery };
}

// Next cannot advance until all selected dates have stock and exactly one
// eligible meal per day. The server still validates the final quote and stock.
export function weeklyPlanSelectionState(menus:PlanMenu[],dates:string[],selected:string[],quantity:number) {
  const chosenDates=new Set(dates);
  const groups=groupPlanMenus(menus);
  const available=groups.filter(([,options])=>options.some(menu=>menu.servings>=quantity));
  const days=groups.filter(([date])=>chosenDates.has(date));
  const chosen=selectedPlanMenus(menus.filter(menu=>chosenDates.has(menu.serviceDate)),selected,quantity);
  const readyDates=chosenDates.size>=3&&chosenDates.size<=7&&days.length===chosenDates.size&&days.every(([,options])=>options.some(menu=>menu.servings>=quantity));
  const chosenDaySet=new Set(chosen.map(menu=>menu.serviceDate));
  const remaining=days.filter(([date])=>!chosenDaySet.has(date)).map(([date])=>date);
  return {available,days,chosen,remaining,readyDates,readyReview:readyDates&&remaining.length===0&&chosen.length===days.length};
}
