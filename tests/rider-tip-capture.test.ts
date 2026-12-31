import test from "node:test";
import assert from "node:assert/strict";
import {verifyHeldTip} from "../lib/rider-tip-capture";

const intent={payerId:"customer",riderId:"rider",amountPaise:2000,riderNetPaise:1800,platformSharePaise:200,providerMode:"test",providerOrderId:"order_one"};
const delivery={payers:["customer"],riderId:"rider"};
const capture={amount:2000,refunded:0,orderId:"order_one"};
test("held rider tip matches the current delivery and exact 90/10 split",()=>{
 assert.doesNotThrow(()=>verifyHeldTip(intent,delivery,capture));
 for(const change of [{platformSharePaise:201},{riderNetPaise:1799},{providerMode:"live"},{payerId:"stranger"},{providerOrderId:"order_two"}])
  assert.throws(()=>verifyHeldTip({...intent,...change},delivery,capture),/UNVERIFIED/);
});
test("rider reassignment and self tipping fail closed",()=>{
 assert.throws(()=>verifyHeldTip(intent,{...delivery,riderId:"replacement"},capture));
 assert.throws(()=>verifyHeldTip({...intent,payerId:"rider"},{...delivery,payers:["rider"]},capture));
});
test("partial refund, missing refund evidence and mismatched total block first capture",()=>{
 for(const change of [{refunded:1},{refunded:undefined},{refunded:2000},{amount:1999}])
  assert.throws(()=>verifyHeldTip(intent,delivery,{...capture,...change}),/UNVERIFIED/);
});
