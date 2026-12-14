import test from "node:test";
import assert from "node:assert/strict";
import {weekMenus,weekEnd,tastingOpen} from "../lib/tasting-week";
import {pilotMenus,PILOT_KITCHENS} from "../lib/pilot-catalog";
import {PILOT_STEPS,pilotTransition} from "../lib/pilot-payment-policy";

test("week ends at noon India time on Dec 21",()=>{
 assert.equal(tastingOpen(new Date("2026-12-13T18:29:59Z")),false);
 assert.equal(tastingOpen(new Date("2026-12-14T07:00:00Z")),true);
 assert.equal(weekEnd.toISOString(),"2026-12-21T06:30:00.000Z");
 assert.equal(tastingOpen(weekEnd),false);
});
test("ten distinct menus keep the original practice catalogue intact",()=>{
 const list=pilotMenus(weekMenus);
 assert.equal(list.length,10);
 for(const k of list){
   assert.equal(new Set(k.meals.map(m=>m.id)).size,4);
   assert.equal(new Set(k.meals.map(m=>m.name)).size,4);
   assert.ok(k.meals.every(m=>m.price>0&&m.servings>0));
 }
 assert.ok(PILOT_KITCHENS.every(k=>k.meals.length===2));
});
test("only kitchen then rider can complete the test order",()=>{
 PILOT_STEPS.slice(1).forEach((next,i)=>{
   assert.equal(pilotTransition(i<3?"mother":"courier",PILOT_STEPS[i],next,true),true);
   assert.equal(pilotTransition("customer",PILOT_STEPS[i],next,true),false);
 });
});
