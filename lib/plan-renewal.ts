import { groupPlanMenus, type PlanMenu } from "./customer-plan-selection";

export type PlanRenewalDay = { day: string; mealId: string | null; name: string };
type Preferences = { period: string; quantity: number; days: PlanRenewalDay[]; addressId?: string };
const weekday = (day: string) => new Date(day + "T00:00:00Z").getUTCDay();
const normalizeName = (name: string) => name.normalize("NFKC").trim().toLowerCase();

export function preparePlanRenewal(menus: PlanMenu[], preferences: Preferences) {
  const available = groupPlanMenus(menus.filter(menu =>
    (menu.mealPeriod ?? "LUNCH") === preferences.period && menu.servings >= preferences.quantity
  ));
  const matches = new Map<string, PlanMenu>();
  for (const previous of preferences.days) {
    for (const [day, options] of available) {
      if (day <= previous.day || weekday(day) !== weekday(previous.day) || matches.has(day)) continue;
      const match = options.find(menu => previous.mealId && menu.mealId === previous.mealId)
        ?? options.find(menu => normalizeName(menu.name) === normalizeName(previous.name));
      if (!match) continue;
      matches.set(day, match);
      break;
    }
  }
  return {
    period: preferences.period,
    quantity: preferences.quantity,
    addressId: preferences.addressId,
    dateIds: [...matches.keys()].sort(),
    menuIds: [...matches.values()].map(menu => menu.menuId),
    requestedDays: preferences.days.length,
  };
}

export type PreparedPlanRenewal = ReturnType<typeof preparePlanRenewal>;
