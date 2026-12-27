import test from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
import {MealCatalogPhoto} from "../components/catalog-meal";
import {mealIllustration,namedMealIllustration} from "../lib/meal-illustration";
import {kitchenPreviewPhoto} from "../lib/kitchen-preview-media";
import rules from "../lib/meal-illustrations.json";
test("all named illustrations are local, unique and present",()=>{
  assert.equal(new Set(rules.map(r=>r.file)).size,12);
  for(const rule of rules)assert.ok(existsSync("public/assets/meal-illustrations/"+rule.file));
});
test("dish-specific, stable fallbacks respect dietary metadata",()=>{
  const cases=[["Veg burger","BASE","VEGETARIAN","veg-burger"],["Veg sandwich","BASE","VEGETARIAN","veg-sandwich"],["Chicken burger","CHICKEN","NON_VEGETARIAN","chicken-burger"],["Chicken sandwich","CHICKEN","NON_VEGETARIAN","chicken-sandwich"],["Suji upma","BASE","VEGETARIAN","upma"],["Chuda Santula","BASE","VEGETARIAN","chuda-santula"],["Sattu drink","BASE","VEGETARIAN","sattu-drink"],["Lemon water","BASE","VEGETARIAN","lime-drink"],["Masala dosa","BASE","VEGETARIAN","dosa"],["Idli","BASE","VEGETARIAN","idli"],["पोहा","BASE","VEGETARIAN","poha"],["Chicken biryani","CHICKEN","NON_VEGETARIAN","chicken-biryani"]];
  for(const [name,tier,category,photo] of cases){
    const result=mealIllustration({name,tier,category});
    assert.equal(result,"/assets/meal-illustrations/"+photo+".webp");
    assert.equal(mealIllustration({name,tier,category}),result);
  }
  assert.equal(namedMealIllustration({name:"Chicken burger",category:"VEGETARIAN",tier:"BASE"}),null);
  assert.equal(namedMealIllustration({name:"Egg sandwich",category:"NON_VEGETARIAN",tier:"EGG"}),null);
  assert.equal(namedMealIllustration({name:"Mutton burger",category:"NON_VEGETARIAN",tier:"MUTTON"}),null);
  assert.equal(namedMealIllustration({name:"Sattu powder",tier:"BASE"}),null);
  assert.match(mealIllustration({name:"Sattu powder",tier:"BASE"}),/sonali-sattu/);
  assert.match(mealIllustration({name:"Unknown dish",tier:"CHICKEN"}),/pilot-chicken/);
  assert.match(mealIllustration({name:"Unknown dish",tier:"CHICKEN",category:"VEGETARIAN"}),/home-one-day/);
  assert.equal(kitchenPreviewPhoto({name:"Mystery product"}),null);
  assert.match(kitchenPreviewPhoto({name:"Sattu drink",kitchen:"Other kitchen"})??"",/sattu-drink/);
});
test("generated imagery is never labelled verified, and retains period",()=>{
  const html=renderToStaticMarkup(<MealCatalogPhoto name="Veg sandwich" tier="BASE" category="VEGETARIAN" mealPeriod="BREAKFAST"/>);
  assert.match(html,/veg-sandwich.webp/);assert.match(html,/Illustrative photo/);assert.match(html,/Breakfast/);assert.doesNotMatch(html,/Verified/);
});
