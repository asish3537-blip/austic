import test from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {KitchenMenu} from "../components/kitchen-menu";
import type {KitchenMeal} from "../lib/customer-kitchen-types";
const meal:KitchenMeal={id:"daily",menuId:"daily-menu",name:"Dal rice",category:"VEGETARIAN",tier:"BASE",components:[],price:90,serviceDate:"2027-01-01",deliveryTime:"12:30",mealPeriod:"LUNCH",servings:5,oneTimeOnly:true};
const props={kitchenId:"kitchen",kitchenName:"Kitchen",meals:[meal,{...meal,id:"other",menuId:"other-menu",name:"Chicken curry",category:"NON_VEGETARIAN"}],sample:false,canOrder:true};
test("daily menu renders published food immediately after a compact collapsed toolbar",()=>{
 const html=renderToStaticMarkup(<KitchenMenu {...props}/>);
 assert.match(html,/class="pk-daily-filter-row"/);
 assert.match(html,/aria-label="Search meals by voice or text"/);
 assert.match(html,/Any diet/);
 assert.doesNotMatch(html,/type="search"|class="pk-periods"/);
 assert.match(html,/2 meals/);
 assert.ok(html.indexOf('class="pk-daily-filter-row"')<html.indexOf("Dal rice"));
 assert.match(html,/Chicken curry/);
 assert.match(html,/data-view="list"/);
});
test("a search deep link keeps the text search visible and retains matching menus",()=>{
 const html=renderToStaticMarkup(<KitchenMenu {...props} initialQuery="Dal"/>);
 assert.match(html,/type="search"[^>]*aria-label="Search meals"/);
 assert.match(html,/Dal rice/);
 assert.doesNotMatch(html,/Chicken curry/);
});
