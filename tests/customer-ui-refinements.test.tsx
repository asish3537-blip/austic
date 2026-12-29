import test from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {kitchenDietMarks} from "../lib/customer-kitchen-types";
import {KitchenDietMarks} from "../components/kitchen-diet-marks";
import {readFileSync} from "node:fs";

test("kitchen diet marks reflect all published categories and never invent a diet",()=>{
  assert.deepEqual(kitchenDietMarks([{category:"VEGAN"},{category:"VEGETARIAN"},{category:"NON_VEGETARIAN"}]),{veg:true,nonveg:true});
  assert.deepEqual(kitchenDietMarks([{category:"VEGAN"}]),{veg:true,nonveg:false});
  assert.deepEqual(kitchenDietMarks([{category:"NON_VEGETARIAN"}]),{veg:false,nonveg:true});
  assert.deepEqual(kitchenDietMarks([{category:"UNKNOWN"},{}]),{veg:false,nonveg:false});
  const mixed=renderToStaticMarkup(<KitchenDietMarks meals={[{category:"VEGETARIAN"},{category:"NON_VEGETARIAN"}]}/>);
  assert.match(mixed,/is-veg/);assert.match(mixed,/is-nonveg/);
  assert.equal(renderToStaticMarkup(<KitchenDietMarks meals={[]}/>),"");
});
test("weekly meal actions appear before eligible choices, while reserve still needs the quote",()=>{
  const source=readFileSync("components/weekly-plan-picker.tsx","utf8");
  assert.ok(source.indexOf("subscription-day-navigation")<source.indexOf("visual-plan-options"));
  assert.match(source,/chosenIds\.includes\(menu\.menuId\)\)return/);
  assert.match(source,/disabled=\{unavailable\} onChange=\{\(\)=>choose\(menu\)\}/);
  assert.match(source,/!readyReview\|\|!delivery\?\.available\|\|!review\.quote/);
});
