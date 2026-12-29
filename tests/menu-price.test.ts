import {test} from "node:test";
import assert from "node:assert/strict";
import {menuPrice,kitchenShare,mealSnapshot,includedDelivery} from "../lib/menu-price";
test("new meal prices cover base delivery and target contribution once",()=>{
 assert.deepEqual([69,79,99].map(n=>menuPrice(n)),[96,107,129]);
 assert.equal(menuPrice(69,12),100);
 assert.equal(kitchenShare(mealSnapshot(69,2),0),138);
 assert.equal(kitchenShare({},60),60);
 assert.equal(includedDelivery(96,true),true);
 assert.equal(includedDelivery(199.99),false);
 assert.equal(includedDelivery(200),true);
});
test("mixed plans use a delivery waiver per day, not on other days",async()=>{
 Object.assign(globalThis,{paustikPrisma:{dispatchPolicy:{findUnique:async()=>null}}});
 const {priceCheckout}=await import("../lib/checkout-pricing");
 const quote=await priceCheckout({order:{count:async()=>1}} as never,"user",{target:"menus",food:[96,69,200],included:[true,false,false],distanceKm:1});
 assert.deepEqual(quote.delivery,[0,7.2,0]);
 assert.deepEqual(quote.platformFees,[2.36,1.7,4.94]);
 assert.equal(quote.total,381.2);
});
import {isNonVegetarianMeal,kitchenStartingPrice,mealPriceAllowed,suggestedKitchenPrice} from "../lib/marketplace-rules";

test("new kitchen price floors support veg breakfast, veg plans and seafood without hiding legacy menus",()=>{
  assert.equal(kitchenStartingPrice("BREAKFAST","BASE"),50);
  assert.equal(kitchenStartingPrice("LUNCH","BASE"),49);
  assert.equal(kitchenStartingPrice("DINNER","SEAFOOD"),89);
  assert.equal(suggestedKitchenPrice("DINNER","BASE"),69);
  assert.equal(isNonVegetarianMeal("SEAFOOD"),true);
  assert.equal(mealPriceAllowed("MUTTON",menuPrice(89),"DINNER",89),true);
  assert.equal(mealPriceAllowed("EGG",79),true);
});
