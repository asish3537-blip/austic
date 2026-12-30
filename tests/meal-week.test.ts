import test from "node:test";
import assert from "node:assert/strict";
import {mealWeek} from "../lib/meal-week";
test("week labels use Thursday and preserve exact selected boundaries",()=>{
 assert.equal(mealWeek(["2026-12-31","2027-01-01"],"en-IN")?.title,"December · Week 5");
 assert.equal(mealWeek(["2027-01-04","2027-01-10"],"en-IN")?.title,"January · Week 1");
 assert.match(mealWeek(["2027-01-11"],"hi-IN")!.title,/सप्ताह/);
 assert.match(mealWeek(["2027-01-11"],"or-IN")!.title,/ସପ୍ତାହ/);
 assert.equal(mealWeek([],"en-IN"),null);
});