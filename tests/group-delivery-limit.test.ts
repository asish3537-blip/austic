import test from "node:test";
import assert from "node:assert/strict";
import {batchProblem,localMealCapacity,MAX_BATCH_MEALS} from "../lib/dispatch-rules";
import {deliveryStop} from "../lib/delivery-batches";
import {splitFood} from "../lib/settlement";
import {allocateOrderCommission} from "../lib/order-commission";
const pin={latitude:20.3,longitude:85.8};
const stop=(id:string,quantities:number[],snapshot:unknown={maxLocalMealUnits:5},orderNumber="PS-TEST")=>deliveryStop(id,{id,orderNumber,policySnapshot:snapshot,items:quantities.map(quantity=>({quantity})),scheduledFor:new Date("2026-12-28T07:00:00Z"),kitchen:pin,address:pin});
test("five apartment customers may share one collection; a sixth cannot join",()=>{
 const batch=Array.from({length:5},(_,i)=>stop(String(i),[1]));
 assert.equal(batchProblem(batch,30),null);
 assert.match(batchProblem([...batch,stop("sixth",[1])],30)!,/five/);
 assert.equal(localMealCapacity(30),MAX_BATCH_MEALS);
 assert.equal(localMealCapacity(3),3);
});
test("multi-quantity orders count every meal, and legacy oversized jobs remain separate",()=>{
 assert.equal(batchProblem([stop("a",[2,1]),stop("b",[2])],5),null);
 assert.match(batchProblem([stop("a",[2,1]),stop("b",[3])],30)!,/capacity/);
 assert.match(batchProblem([stop("new",[6])],30)!,/capacity/);
 const legacy=stop("old",[8],{});
 assert.equal(batchProblem([legacy],8),null);
 assert.match(batchProblem([legacy,stop("b",[1])],30)!,/separately/);
});
test("five separately billed meals retain their checkout fees and commission",()=>{
 const platform=splitFood(40).platformFeePaise;
 assert.equal(platform,400);
 const bill=4000+900+platform;
 const each=allocateOrderCommission(bill,3000,1000);
 assert.equal(each.chargedPaise,265);
 assert.equal(5*platform,2000);
 assert.equal(5*each.chargedPaise,1325);
});
