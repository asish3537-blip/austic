import {kitchenMoney} from "../lib/customer-kitchen-types";
import {test} from "node:test";
import assert from "node:assert/strict";
import {sameDay,unpaidCutoff} from "../lib/meal-dispatch-day";
import {mealDayCutoff,canSkipMealDay} from "../lib/meal-day-cancellation";
test("offers stay within the IST service date",()=>{
 const start=Date.parse("2026-12-26T18:30:00Z");
 for(const offset of [-1,0,86399999,86400000])assert.equal(sameDay(new Date(start+offset),start),offset>=0&&offset<86400000);
});
test("two hours from creation",()=>assert.equal(unpaidCutoff(new Date(7200000)).getTime(),0));
test("cancellation closes at cutoff and after preparation",()=>{
 const at=mealDayCutoff(new Date(5*3600000));
 assert.equal(at.getTime(),3600000);
 assert.equal(canSkipMealDay("CONFIRMED",at,new Date(3599999)),true);
 assert.equal(canSkipMealDay("ORDER_PLACED",at,at),false);
 assert.equal(canSkipMealDay("PREPARING",at,new Date(0)),false);
 assert.equal(mealDayCutoff(new Date(0),at),at);
});
test("weekly checkout keeps paise in the fees and payment total",()=>{
 assert.equal(kitchenMoney(5.45),"₹5.45");
 assert.equal(kitchenMoney(14.5),"₹14.50");
 assert.equal(kitchenMoney(622.65),"₹622.65");
 assert.equal(kitchenMoney(69),"₹69");
});
import {participantWindow} from "../lib/meal-dispatch-day";
test("participant alert is at most four hours early and cannot cross midnight IST",()=>{
 const morning=participantWindow(new Date("2026-12-27T03:00:00Z"));
 assert.equal(morning.lte.toISOString(),"2026-12-27T07:00:00.000Z");
 const evening=participantWindow(new Date("2026-12-27T18:29:00Z"));
 assert.equal(evening.lt.toISOString(),"2026-12-27T18:30:00.000Z");
});
