import {test} from "node:test";
import assert from "node:assert/strict";
import {mealSuggestions} from "../lib/meal-suggestions";
import {checkMealName,checkKitchenName,DuplicateName,nameKey} from "../lib/unique-menu-names";

test("name suggestions use complete words or prefixes and offer the right category",()=>{
  const [match]=mealSuggestions("roti and paneer");
  assert.deepEqual(match,["Roti Paneer Sabji Meal","Roti served with paneer sabji.","CHEESE"]);
  assert.equal(mealSuggestions("paneer chapati sabzi")[0],match);
  assert.equal(mealSuggestions("fish curry")[0][2],"SEAFOOD");
  assert.deepEqual(mealSuggestions("unknown dish"),[]);
  assert.deepEqual(mealSuggestions(""),[]);
});

test("kitchen conflicts use city and name together",async()=>{
  const tx={$queryRaw:async (_:unknown,...args:string[])=>args.length===2&&args[0]==="pune"&&args[1]==="home food"?[{id:"1"}]:[]} as unknown as Parameters<typeof checkKitchenName>[0];
  await assert.rejects(checkKitchenName(tx," Pune ","HOME   Food"),DuplicateName);
  await checkKitchenName(tx,"Mumbai","Home Food");
});

test("meal conflict respects kitchen, day and period, including repeated dates on edit",async()=>{
  const date=new Date("2026-12-28"),next=new Date("2026-12-29");
  const slot={serviceDate:date,mealPeriod:"LUNCH"};
  const tx={menu:{findMany:async({where}: {where:{kitchenId:string;mealId?:unknown}})=>
    typeof where.mealId==="string"?[slot]:where.kitchenId==="A"?[{...slot,meal:{name:"Dal   Rice"}}]:[]}} as unknown as Parameters<typeof checkMealName>[0];
  assert.equal(nameKey(" DAL  Rice "),"dal rice");
  await assert.rejects(checkMealName(tx,"A","dal rice",[slot]),DuplicateName);
  await checkMealName(tx,"B","dal rice",[slot]);
  await checkMealName(tx,"A","dal rice",[{...slot,mealPeriod:"DINNER"}]);
  await checkMealName(tx,"A","dal rice",[{...slot,serviceDate:next}]);
  await assert.rejects(checkMealName(tx,"A","dal rice",[{...slot,serviceDate:next}],{id:"2",mealId:"m"}),DuplicateName);
});
