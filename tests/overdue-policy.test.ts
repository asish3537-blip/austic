import {test} from "node:test";
import assert from "node:assert/strict";
import {overdueCutoff} from "../lib/overdue-policy";
import {canSkipMealDay,mealDayCutoff} from "../lib/meal-day-cancellation";

test("delay threshold crosses midnight IST only at two elapsed hours", () => {
  const due = new Date("2026-12-27T23:00:00+05:30");
  assert.ok(due > overdueCutoff(new Date("2026-12-28T00:59:59.999+05:30")));
  assert.equal(+overdueCutoff(new Date("2026-12-28T01:00:00+05:30")), +due);
});
test("voluntary skip respects the meal deadline and preparation", () => {
  const due = new Date("2026-12-27T13:00:00+05:30");
  const cutoff = mealDayCutoff(due);
  assert.equal(+due - +cutoff, 4*3600000);
  assert.ok(canSkipMealDay("CONFIRMED", cutoff, new Date(+cutoff-1)));
  assert.ok(!canSkipMealDay("CONFIRMED", cutoff, cutoff));
  assert.ok(!canSkipMealDay("PREPARING", cutoff, new Date(+cutoff-1)));
});
