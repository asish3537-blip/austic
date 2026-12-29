import test from "node:test";
import assert from "node:assert/strict";
import {pendingCartGroups,type PendingOrderRow} from "../lib/pending-customer-cart";
const now=new Date("2027-01-01T05:00:00Z"),ready={onlineReady:true,weeklyReady:true,weeklyTest:false};
const row=(overrides:Partial<PendingOrderRow>={}):PendingOrderRow=>({
 id:"meal-1",orderNumber:"PS-1",subscriptionId:null,status:"ORDER_PLACED",paymentStatus:"PENDING",currency:"INR",policySnapshot:{reservationMinutes:120},
 orderedAt:now,scheduledFor:new Date("2027-01-01T07:00:00Z"),weeklyPaymentDueAt:null,totalAmount:109,kitchen:{name:"Kitchen"},
 items:[{mealName:"Rice",quantity:1}],productRequest:null,payments:[{status:"PENDING",amount:109,weeklyPaymentId:null,idempotencyKey:null}],subscription:null,...overrides
});
test("three-day reservation and three-line pantry checkout count as two unpaid orders",()=>{
 const subscription={status:"ACTIVE",policySnapshot:{fullPlanPaymentVersion:1},mealPlan:{mealCount:3}};
 const days=Array.from({length:3},(_,i)=>row({id:"day-"+i,orderNumber:"PS-D"+i,subscriptionId:"plan-1",subscription,scheduledFor:new Date(now.getTime()+(i+1)*86400000)}));
 const pantry=row({id:"pantry",orderNumber:"PP-1",productRequest:{id:"request"},totalAmount:348,policySnapshot:{groupedCheckout:true,reservationMinutes:120},payments:[{status:"PENDING",amount:348,weeklyPaymentId:null,idempotencyKey:null}],items:[{mealName:"Pickle",quantity:1},{mealName:"Papad",quantity:2},{mealName:"Spice",quantity:1}]});
 const groups=pendingCartGroups([...days.reverse(),pantry],ready,now);
 assert.equal(groups.length,2);
 const [plan,product]=groups;
 assert.equal(plan.kind,"weekly");assert.equal(plan.days.length,3);assert.equal(plan.days[0].id,"day-0");assert.equal(plan.amountDue,327);assert.equal(plan.payable,true);
 assert.equal(product.kind,"product");assert.equal(product.days[0].items.length,3);assert.equal(product.amountDue,348);assert.equal(product.payable,true);assert.match(product.href,/\/customer\/purchases/);
 assert.equal(pendingCartGroups([...days,{...pantry,paymentStatus:"CAPTURED"}],ready,now).length,1);
});
test("only active, unexpired, online unpaid orders belong in cart",()=>{
 const rows=[row(),row({id:"paid",paymentStatus:"CAPTURED"}),row({id:"cash",policySnapshot:{paymentMode:"COD"}}),row({id:"cancelled",status:"CANCELLED"}),row({id:"failed",status:"FAILED"}),row({id:"delivered",status:"DELIVERED"}),row({id:"expired",orderedAt:new Date(now.getTime()-3*3600000)}),row({id:"bad-currency",currency:"USD"})];
 assert.deepEqual(pendingCartGroups(rows,ready,now).map(g=>g.id),["order:meal-1"]);
});
test("authorized payment remains visible without a new pay action",()=>{
 const [g]=pendingCartGroups([row({paymentStatus:"AUTHORIZED",payments:[{status:"AUTHORIZED",amount:109,weeklyPaymentId:null,idempotencyKey:"previous"}]})],ready,now);
 assert.equal(g.amountDue,109);assert.equal(g.payable,false);
});
test("configured payment availability and incomplete full-plan reservations are respected",()=>{
 const [single]=pendingCartGroups([row()],{...ready,onlineReady:false},now);assert.equal(single.payable,false);
 const [plan]=pendingCartGroups([row({subscriptionId:"plan",subscription:{status:"ACTIVE",policySnapshot:{fullPlanPaymentVersion:1},mealPlan:{mealCount:3}}})],ready,now);
 assert.equal(plan.payable,false);
 const [ambiguous]=pendingCartGroups([row({payments:[]})],ready,now);assert.equal(ambiguous.amountDue,null);assert.equal(ambiguous.payable,false);
});
