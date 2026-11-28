import type { KitchenMeal } from "./customer-kitchen-types";

export const reorderItemSelect = { mealId: true, mealName: true, quantity: true, unitPrice: true } as const;

export type PreviousMeal = { mealId: string; mealName: string; unitPrice: number };
export type RepeatOrder = { items: PreviousMeal[]; currency: string };

export function repeatMealLink(kitchenId: string, orderId: string) {
  return `/customer/kitchens/${encodeURIComponent(kitchenId)}?repeat=${encodeURIComponent(orderId)}#kitchen-menu`;
}

export function repeatMenu(meals: KitchenMeal[], items: PreviousMeal[]) {
  const byId = new Map(items.filter(item => item.mealId).map(item => [item.mealId, item]));
  const available = meals.filter(meal => meal.menuId && meal.servings > 0 && byId.has(meal.id));
  const availableIds = new Set(available.map(meal => meal.id));
  return { byId, available, unavailable: items.filter(item => !availableIds.has(item.mealId)) };
}

export const previousPriceText = "Previous price per serving: {previous}";
export const changedPriceText = "Price per serving changed from {previous} to {current}.";
export const supportSubjectText = "Help with order {order}";
export const supportBodyText = "Hi Paustik, I need help with order {order}. Please help me with:";

export function orderSupportLinks(orderNumber: string, translate: (text: string) => string) {
  const reference = orderNumber.replace(/[\r\n\u0000-\u001f\u007f]/g, " ").trim().slice(0, 80);
  const subject = translate(supportSubjectText).replace("{order}", reference);
  const message = translate(supportBodyText).replace("{order}", reference) + " ";
  return {
    email: "mailto:paustikdelivery@gmail.com?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(message),
    whatsapp: "https://wa.me/918310219023?text=" + encodeURIComponent(message),
  };
}
