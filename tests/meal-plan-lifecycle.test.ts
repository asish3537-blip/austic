import assert from "node:assert/strict";
import test from "node:test";
import type { Prisma } from "../app/generated/prisma/client";
import { closeFinishedMealPlans } from "../lib/meal-plan-lifecycle";
import { weeklyMealSchedule, weeklyPaymentExpired } from "../lib/weekly-meal-schedule";
import { selectedPlanMenus, planTotals, type PlanMenu } from "../lib/customer-plan-selection";

test("3 distinct dates are selected and charged once each; cutoff is inclusive", () => {
  const menus:PlanMenu[] = [1,2,3].map(i=>({menuId:"m"+i,name:"Meal "+i,serviceDate:"2026-12-2"+i,price:100,servings:3}));
  const chosen = selectedPlanMenus(menus, ["m1","m1","m2","m3"],2);
  assert.equal(chosen.length,3);
  assert.equal(planTotals(chosen,2).meals,600);
  const slot=new Date("2026-12-22T07:00:00.000Z");
  const {cookingAt,paymentDueAt}=weeklyMealSchedule(slot);
  assert.equal(cookingAt.toISOString(),"2026-12-22T06:00:00.000Z");
  assert.equal(paymentDueAt.toISOString(),"2026-12-22T02:00:00.000Z");
  assert.equal(weeklyPaymentExpired(paymentDueAt,new Date(paymentDueAt.getTime()-1)),false);
  assert.equal(weeklyPaymentExpired(paymentDueAt,paymentDueAt),true);
});

test("only terminal nonempty manual meal plans are closed, and unpaid active days prevent closure", async () => {
  const entries=[
    {id:"finished",status:"ACTIVE",manual:true,orders:["DELIVERED","DELIVERED","CANCELLED"]},
    {id:"cancelled",status:"ACTIVE",manual:true,orders:["CANCELLED","CANCELLED","CANCELLED"]},
    {id:"active",status:"ACTIVE",manual:true,orders:["DELIVERED","CONFIRMED","CANCELLED"]},
    {id:"empty",status:"ACTIVE",manual:true,orders:[]},
    {id:"recurring",status:"ACTIVE",manual:false,orders:["DELIVERED"]},
  ];
  const calls:Prisma.SubscriptionUpdateManyArgs[]=[];
  const tx={subscription:{updateMany:async(args:Prisma.SubscriptionUpdateManyArgs)=>{
    calls.push(args);
    const where=args.where!;
    const accepted=where.orders!.every!.status;
    const allowed=typeof accepted==="string"?[accepted]:(accepted as {in:string[]}).in;
    let count=0;
    for(const row of entries){
      if(row.status!==where.status||!row.manual||!row.orders.length||!row.orders.every(s=>allowed.includes(s)))continue;
      row.status=args.data.status as string;
      count++;
    }
    return {count};
  }}} as unknown as Prisma.TransactionClient;
  assert.deepEqual(await closeFinishedMealPlans(tx),{cancelled:1,expired:1});
  assert.deepEqual(entries.map(row=>row.status),["EXPIRED","CANCELLED","ACTIVE","ACTIVE","ACTIVE"]);
  assert.deepEqual(await closeFinishedMealPlans(tx),{cancelled:0,expired:0});
  assert.deepEqual(calls[0]?.where?.preferences,{path:["renewal"],equals:"MANUAL"});
});
