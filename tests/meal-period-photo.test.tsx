import test from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {MealCatalogPhoto} from "../components/catalog-meal";
import {parseCart} from "../lib/customer-cart";

test("meal photos identify only the scheduled period and retain the illustration notice",()=>{
  for(const [mealPeriod,caption] of Object.entries({BREAKFAST:"Breakfast",LUNCH:"Lunch",DINNER:"Dinner"})){
    const html=renderToStaticMarkup(<MealCatalogPhoto tier="BASE" mealPeriod={mealPeriod}/>);
    assert.ok(html.includes('class="meal-period-badge">'+caption+'</b>'));
    assert.match(html,/Illustrative photo/);
  }
  for(const period of [undefined,"UNKNOWN"])
    assert.doesNotMatch(renderToStaticMarkup(<MealCatalogPhoto mealPeriod={period}/>),/meal-period-badge/);
});

test("cart reload preserves the meal period and keeps older items without guessing a period",()=>{
  const id="11111111-1111-4111-8111-111111111111";
  const line={id,kind:"meal",kitchenId:id,name:"Thali",kitchen:"Kitchen",serviceDate:"2026-12-29",deliveryTime:"19:00",tier:"BASE",price:110,min:1,max:8,quantity:1};
  for(const mealPeriod of ["DINNER",undefined]){
    const [saved]=parseCart([{...line,mealPeriod}]);
    assert.ok(saved?.kind==="meal");
    assert.equal(saved.mealPeriod,mealPeriod);
  }
});
