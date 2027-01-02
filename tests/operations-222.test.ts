import test from "node:test";
import assert from "node:assert/strict";
import {matchesPartnerPayment} from "../components/partner-order-browser";
import {mealSuggestions} from "../lib/meal-suggestions";
test("QR dues do not inflate unpaid prepayment counts",()=>{
 const rows=[{paymentStatus:"PENDING",cod:true},{paymentStatus:"PENDING",cashPaise:5100},{paymentStatus:"PENDING"},{paymentStatus:"CAPTURED",cod:true}];
 assert.deepEqual((["all","paid","unpaid","delivery"] as const).map(f=>rows.filter(r=>matchesPartnerPayment(r,f)).length),[4,1,1,2]);
});
test("Dish and ingredient suggestions include Odia meals",()=>{
 assert.ok(mealSuggestions("Dahi Vada").some(([name])=>name.includes("Cuttack")));
 assert.ok(mealSuggestions("Chicken").every(([name])=>name.includes("Chicken")));
 assert.ok(mealSuggestions("pumpkin").some(([name])=>name.includes("Dalma")));
});
