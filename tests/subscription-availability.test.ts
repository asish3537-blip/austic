import test from "node:test";
import assert from "node:assert/strict";
import {subscriptionDayCount,subscriptionPresets} from "../lib/subscription-availability";
const meal=(day:number,extra={})=>({serviceDate:"2026-12-"+day,mealPeriod:"LUNCH",servings:5, ...extra});
test("only distinct stocked regular dates in one meal period make a plan available",()=>{
 const rows=[meal(21),meal(21),meal(22),meal(23,{oneTimeOnly:true}),meal(24,{servings:0}),meal(25,{mealPeriod:"DINNER"})];
 assert.equal(subscriptionDayCount(rows,"LUNCH"),2);
 assert.deepEqual(subscriptionPresets(rows,"LUNCH"),[]);
 assert.deepEqual(subscriptionPresets([...rows,meal(26)],"LUNCH"),[3]);
 assert.deepEqual(subscriptionPresets([...rows,meal(26),meal(27),meal(28)],"LUNCH"),[3,5]);
 assert.deepEqual(subscriptionPresets([...rows,meal(26),meal(27),meal(28),meal(29),meal(30)],"LUNCH"),[3,5,7]);
 assert.deepEqual(subscriptionPresets([...rows,meal(26)],"LUNCH",6),[]);
});
