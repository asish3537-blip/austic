import { test } from "node:test";
import assert from "node:assert/strict";
import { repeatMealLink, repeatMenu, orderSupportLinks } from "../lib/order-actions";
import { translated } from "../lib/ui-translations";
import type { KitchenMeal } from "../lib/customer-kitchen-types";

const meal: KitchenMeal = {
  id: "dalma", menuId: "current-slot", name: "Dalma with greens", serviceDate: "2026-11-30",
  price: 99.5, servings: 2, deliveryTime: "12:30", category: "VEGETARIAN", tier: "BASE", components: [],
};

test("repeat links identify the original order and resolve to one-time ordering", () => {
  const url = new URL(repeatMealLink("kitchen/id", "order/id"), "https://paustik.in");
  assert.equal(url.pathname, "/customer/kitchens/kitchen%2Fid");
  assert.deepEqual([...url.searchParams], [["repeat", "order/id"]]);
  assert.equal(url.hash, "#kitchen-menu");
});

test("repeat matches renamed meals by ID across current dates and excludes sold-out slots and same-name substitutes", () => {
  const previous = { mealId: meal.id, mealName: "Original dalma", unitPrice: 85 };
  const unavailable = { mealId: "rice", mealName: "Rice", unitPrice: 25 };
  const later = { ...meal, menuId: "later", serviceDate: "2026-12-01" };
  const current = [
    { ...meal, id: "other-dalma", menuId: "same-name", name: "Original dalma" },
    { ...meal, menuId: "sold-out", servings: 0 },
    { ...meal, menuId: undefined },
    { ...meal, id: "rice", menuId: "rice-sold-out", servings: 0 },
    meal,
    later,
  ];

  const matches = repeatMenu(current, [previous, unavailable]);
  assert.deepEqual(matches.available, [meal, later]);
  assert.deepEqual(matches.unavailable, [unavailable]);
  assert.equal(matches.byId.get(meal.id)?.unitPrice, 85);
  assert.deepEqual(repeatMenu(current, []).available, []);
});

test("localized support includes the exact order reference in both drafts and email subject", () => {
  for (const language of ["en", "hi", "or"] as const) {
    const reference = "PS-123&45";
    const support = orderSupportLinks(reference, key => translated(key, language));
    const email = new URL(support.email);
    const whatsapp = new URL(support.whatsapp);
    const subject = email.searchParams.get("subject");
    const body = email.searchParams.get("body");
    assert.equal(email.pathname, "paustikdelivery@gmail.com");
    assert(subject?.includes(reference));
    assert(body?.includes(reference));
    assert.equal(whatsapp.searchParams.get("text"), body);
    if (language !== "en") assert(!body?.startsWith("Hi Paustik"));
  }
  const injected = new URL(orderSupportLinks("PS-2\n&Bcc=other", key => key).email);
  assert(!injected.searchParams.has("Bcc"));
  assert(!injected.searchParams.get("subject")?.includes("\n"));
});
