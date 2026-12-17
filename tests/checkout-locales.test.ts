import test from "node:test";
import assert from "node:assert/strict";
import {journeyCopy} from "../lib/journey-copy";
import {serviceLabel} from "../lib/service-labels";
import {separateCharges} from "../lib/bill-lines";
import {kitchenMenuDate} from "../lib/customer-kitchen-types";

test("Marketplace quotes never represent unexplained charges as zero",()=>{
  const q={subtotal:99.99,deliveryFee:29.11,discount:10,total:119.10};
  assert.deepEqual(separateCharges(q),{platform:0,gstAdded:0,demand:0});
  assert.equal(separateCharges({...q,total:119.11}),null);
});
test("Journey translations use the selected script and keep variables",()=>{
  for(const key of Object.keys(journeyCopy)){
    for(const lang of ["hi","or"] as const){
      const value=serviceLabel(key,lang)??"";
      assert.match(value,lang==="hi"?/[\u0900-\u097f]/:/[\u0b00-\u0b7f]/);
      assert.deepEqual(value.match(/\{\w+\}/g),key.match(/\{\w+\}/g));
    }
  }
  assert.match(kitchenMenuDate("2026-12-18","or-IN"),/ଶୁକ୍ରବାର/);
  assert.match(kitchenMenuDate("2026-12-18","hi-IN"),/दिस/);
  assert.match(kitchenMenuDate("2026-12-18","en-IN"),/Dec/);
});
