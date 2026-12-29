import assert from "node:assert/strict";
import {test} from "node:test";
import {randomUUID} from "node:crypto";
import {buildPlanDraft,parsePlanDrafts,planDraftHref,planDraftKey,resumePlanDraft,type PlanSelection} from "../lib/customer-plan-draft";
import type {PlanMenu} from "../lib/customer-plan-selection";

const kitchenId=randomUUID(), renewalId=randomUUID();
const dates=["2027-01-02","2027-01-03","2027-01-04"];
const menus:PlanMenu[]=dates.map(serviceDate=>({menuId:randomUUID(),name:"Lunch",serviceDate,price:100,servings:5,mealPeriod:"LUNCH"}));
const initial:PlanSelection={period:"LUNCH",dates,menuIds:[],quantity:2,step:0};
function draft(selection:PlanSelection=initial){const d=buildPlanDraft(kitchenId,"Kitchen",undefined,selection,menus);assert.ok(d);return d;}

test("save dates before selecting all meals or creating a reservation",()=>{
 const d=draft();
 assert.deepEqual(resumePlanDraft(d,menus),{...initial,activeDate:dates[0]});
 const partial=draft({...initial,step:1,activeDate:dates[1],menuIds:[menus[0].menuId]});
 const restored=parsePlanDrafts(JSON.parse(JSON.stringify([partial])))[0];
 assert.deepEqual(restored.meals.map(m=>m.name),["Lunch"]);
 assert.equal(restored.quantity,2);
 assert.deepEqual(resumePlanDraft(restored,menus),{...initial,step:1,activeDate:dates[1],menuIds:[menus[0].menuId]});
});
test("fully selected plan resumes review; unavailable menu goes back for correction",()=>{
 const d=draft({...initial,step:2,menuIds:menus.map(m=>m.menuId)});
 assert.equal(resumePlanDraft(d,menus).step,2);
 const changed=[...menus,{...menus[0],menuId:randomUUID(),servings:5}].filter(m=>m.menuId!==menus[0].menuId);
 assert.equal(resumePlanDraft(d,changed).step,1);
 assert.equal(resumePlanDraft(d,menus.slice(1)).step,0);
 assert.deepEqual(resumePlanDraft(d,menus.slice(1)).dates,dates);
 const retained=buildPlanDraft(kitchenId,"Kitchen",undefined,resumePlanDraft(d,changed),changed,d);
 assert.ok(retained?.meals.some(m=>m.menuId===menus[0].menuId));
});
test("independent meal periods and renewals retain distinct keys and resume URLs",()=>{
 const lunch=draft();
 const breakfast=draft({...initial,period:"BREAKFAST"});
 const renewal=buildPlanDraft(kitchenId,"Kitchen",renewalId,initial,menus)!;
 assert.equal(new Set([lunch,breakfast,renewal].map(planDraftKey)).size,3);
 assert.equal(parsePlanDrafts([lunch,breakfast,renewal]).length,3);
 assert.ok(planDraftHref(breakfast).includes("draftPeriod=BREAKFAST"));
 assert.ok(planDraftHref(renewal).includes("renew="+renewalId));
 assert.equal(parsePlanDrafts([lunch,{...lunch,quantity:4,updatedAt:lunch.updatedAt+1}])[0].quantity,4);
});
test("malformed drafts are ignored and clearing dates removes the draft",()=>{
 const d=draft();
 assert.deepEqual(parsePlanDrafts([null,{...d,kitchenId:"bad"},{...d,dates:["2027-02-30"]},{...d,quantity:0}, {...d,menuIds:[randomUUID()]}]),[]);
 assert.equal(buildPlanDraft(kitchenId,"Kitchen",undefined,{...initial,dates:[]},menus),null);
});
