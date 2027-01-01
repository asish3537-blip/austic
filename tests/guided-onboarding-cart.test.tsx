import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { WizardProgress, WizardStep, invalidWizardField } from "../components/auth-wizard";
import { CustomerMealCard } from "../components/customer-meal-card";
import { KitchenMenu } from "../components/kitchen-menu";
import { SignUpForm } from "../components/auth-forms";
import type { KitchenMeal } from "../lib/customer-kitchen-types";
const meal:KitchenMeal={id:"m1",menuId:"test-menu",name:"Dal rice",description:"Dal and steamed rice",category:"VEGETARIAN",tier:"BASE",components:["Dal","Rice"],price:100,serviceDate:"2026-12-24",deliveryTime:"12:30",servings:3,oneTimeOnly:true};

test("wizard exposes one active step and retains inactive field markup",()=>{
 const html=renderToStaticMarkup(<><WizardProgress steps={["Personal","Kitchen","Verify"]} current={1}/><WizardStep title="Personal" current={1} index={0}><input name="name"/></WizardStep><WizardStep title="Kitchen" current={1} index={1}><input name="kitchen"/></WizardStep></>);
 assert.equal(html.match(/aria-current="step"/g)?.length,1);
 assert.match(html,/data-wizard-step="0" hidden=""/);
 assert.match(html,/data-wizard-step="1"/);
 assert.match(html,/name="name"/);
});
test("Next validates current step only and final submit catches earlier invalid controls",()=>{
 const field=(step:number,valid:boolean)=>({willValidate:true,closest:()=>({dataset:{wizardStep:String(step)}}),checkValidity:()=>valid});
 const prior=field(0,false),current=field(1,true),future=field(2,false);
 const form={querySelectorAll:()=>[prior,current,future]} as unknown as HTMLFormElement;
 assert.equal(invalidWizardField(form,1),undefined);
 assert.equal(invalidWizardField(form,2),future);
 assert.equal(invalidWizardField(form),prior);
});
test("role signup forms expose exactly one active section and retain existing inputs",()=>{
 for(const [role,count] of [["CUSTOMER",3],["MOTHER",5],["DELIVERY_AGENT",4]] as const){
   const html=renderToStaticMarkup(<SignUpForm initialRole={role}/>);
   assert.equal(html.match(/data-wizard-step=/g)?.length,count,role);
   assert.equal(html.match(/data-wizard-step="\d+" hidden=""/g)?.length,count-1,role);
   assert.match(html,/Continue/);
   assert.match(html,/name="email"/);
 }
});
test("meal card shows actual price, dated availability and illustration disclosure",()=>{
 const html=renderToStaticMarkup(<CustomerMealCard meal={{...meal,servings:0}} locale="en-IN"><button disabled>Sold out</button></CustomerMealCard>);
 assert.match(html,/₹100/);
 assert.match(html,/Illustrative photo/);
 assert.match(html,/paustik-menu-sold-out/);
 assert.match(html,/Sold out/);
 assert.match(html,/12:30 IST/);
});
test("one-time menu stays focused on selection rather than mounting checkout",()=>{
 const html=renderToStaticMarkup(<KitchenMenu kitchenId="00000000-0000-4000-8000-000000000001" kitchenName="QA kitchen" meals={[meal]} sample={false} canOrder initialMenuId={meal.menuId}/>);
 assert.match(html,/pk-meal-card-trigger/);
 assert.doesNotMatch(html,/Add to cart/);
 assert.match(html,/₹100/);
 assert.doesNotMatch(html,/paustik-cart-order-summary|checkout-review/);
 assert.doesNotMatch(html,/class="meal-view"/);
});
