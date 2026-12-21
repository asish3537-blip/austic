import assert from "node:assert/strict";
import { test } from "node:test";
import { canSkipMealDay, mealDayCutoff } from "../lib/meal-day-cancellation";
import { preparePlanRenewal } from "../lib/plan-renewal";

test("renewal reuses only a matching weekday, period and available servings", () => {
  const meals = [
    { menuId:"too-few", mealId:"d1", name:"Oats", serviceDate:"2027-01-11", mealPeriod:"BREAKFAST", servings:1, price:60 },
    { menuId:"right-dish", mealId:"d1", name:"Banana oats", serviceDate:"2027-01-11", mealPeriod:"BREAKFAST", servings:3, price:65 },
    { menuId:"same-name", mealId:"new-id", name:"  Chuda upma ", serviceDate:"2027-01-12", mealPeriod:"BREAKFAST", servings:2, price:80 },
    { menuId:"unrelated", mealId:"d3", name:"Dalma", serviceDate:"2027-01-13", mealPeriod:"LUNCH", servings:9, price:99 },
    { menuId:"old", mealId:"d3", name:"Dalma", serviceDate:"2027-01-06", mealPeriod:"BREAKFAST", servings:9, price:99 },
  ];
  const renewal = preparePlanRenewal(meals, {
    period:"BREAKFAST",quantity:2,addressId:"original-address",days:[
      {day:"2027-01-04",mealId:"d1",name:"Oats"},
      {day:"2027-01-05",mealId:"d2",name:"Chuda upma"},
      {day:"2027-01-06",mealId:"d3",name:"Dalma"},
    ],
  });
  assert.deepEqual(renewal.menuIds, ["right-dish", "same-name"]);
  assert.deepEqual(renewal.dateIds, ["2027-01-11", "2027-01-12"]);
  assert.equal(renewal.quantity, 2);
  assert.equal(renewal.requestedDays, 3);
  assert.equal(renewal.addressId, "original-address");
});

test("a weekly meal uses its saved cooking deadline and cannot be skipped at the cutoff", () => {
  const delivery = new Date("2027-01-11T07:00:00Z");
  const weeklyDeadline = new Date("2027-01-11T02:00:00Z");
  assert.equal(mealDayCutoff(delivery).toISOString(), "2027-01-11T03:00:00.000Z");
  assert.equal(mealDayCutoff(delivery,weeklyDeadline), weeklyDeadline);
  assert.equal(canSkipMealDay("CONFIRMED", weeklyDeadline, new Date("2027-01-11T01:59:59Z")), true);
  assert.equal(canSkipMealDay("PREPARING", weeklyDeadline, new Date("2027-01-11T01:59:59Z")), false);
  assert.equal(canSkipMealDay("CONFIRMED", weeklyDeadline, weeklyDeadline), false);
});
