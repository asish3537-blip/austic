import {strict as assert} from "node:assert";
import {test} from "node:test";
import {splitDeliveryDisplay,mealDeliveryDisplay,mealDisplaySubtotal} from "../lib/meal-delivery-display";
import {splitFood} from "../lib/settlement";
test("₹100 plus ₹30: includes ₹15 and itemizes ₹15; platform fee and total unchanged",()=>{
 const d=mealDeliveryDisplay([100],[30]);
 assert.deepEqual(d,{lines:[{food:100,menu:115,included:15,itemized:15,fullDelivery:30}],foodSubtotal:100,menuSubtotal:115,includedDelivery:15,itemizedDelivery:15,fullDelivery:30});
 assert.equal(d.menuSubtotal+d.itemizedDelivery+splitFood(100).platformFeePaise/100,137);
});
test("29, 49, odd paise, free delivery and multi-day delivery preserve every paisa",()=>{
 for(const fee of [29,49,14.5,0,.01,37.13]){
  const d=splitDeliveryDisplay(fee);
  assert.equal(Math.round(d.included*100)+Math.round(d.itemized*100),Math.round(fee*100));
 }
 const d=mealDeliveryDisplay([300,300,300],[29,0,49]);
 assert.equal(d.menuSubtotal+d.itemizedDelivery,978);
 assert.equal(d.includedDelivery,39);assert.equal(d.itemizedDelivery,39);
 assert.equal(mealDisplaySubtotal(100,14.5,3),314.5);
});
test("no delivery contribution changes coupon base, platform fee or paid amount",()=>{
 const d=mealDeliveryDisplay([100],[49]), platform=splitFood(100).platformFeePaise/100;
 assert.equal(d.menuSubtotal,124.5);assert.equal(d.itemizedDelivery,24.5);
 assert.equal(d.menuSubtotal+d.itemizedDelivery+platform,156);
});
