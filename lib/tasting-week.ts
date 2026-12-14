import { PILOT_KITCHENS, type PilotMeal } from "./pilot-catalog";

export const weekEnd = new Date("2026-12-21T12:00:00+05:30");
export function tastingOpen(now = new Date()) {
  return now >= new Date("2026-12-14T00:00:00+05:30") && now < weekEnd;
}

export const weekMenus = Object.fromEntries(PILOT_KITCHENS.map((kitchen, i) => {
  const vegetarian = PILOT_KITCHENS[[0, 2, 6][i % 3]].meals[0];
  const extra = vegetarian.name === kitchen.meals[0].name
    ? PILOT_KITCHENS[i === 0 ? 2 : 0].meals[0] : vegetarian;
  const breakfast: PilotMeal = {
    id: "breakfast", name: i % 2 ? "Chuda with curd" : "Chakuli & ghuguni",
    tier: "BASE", oneTimeOnly: true, servings: 12, price: i % 2 ? 45 : 55,
    description: i % 2 ? "Flattened rice with banana and fresh curd." : "Rice and lentil pancakes with spiced yellow peas.",
    components: i % 2 ? ["Chuda", "Curd", "Banana"] : ["Chakuli", "Ghuguni"],
    ingredients: i % 2 ? "Rice, banana, milk" : "Rice, urad dal, peas, spices",
    allergens: i % 2 ? "Milk" : "",
  };
  return [kitchen.id, [...kitchen.meals, {...extra, id:"veg"}, breakfast]];
}));
