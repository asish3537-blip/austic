import {test} from "node:test";
import assert from "node:assert/strict";
import {customerCoins} from "../lib/customer-coins";
test("welcome coins do not accumulate across sessions",()=>{
 assert.equal(customerCoins([]).total,500);
 assert.equal(customerCoins([]).total,500);
});
test("order bonuses stay fixed across retries and disappear with ineligible orders",()=>{
 const orders=Array.from({length:400},(_,n)=>({id:String(n),orderNumber:"Order "+n}));
 const first=customerCoins(orders);
 assert.deepEqual(customerCoins([...orders,...orders]),first);
 assert.ok(first.awards.every(x=>x.coins>=1&&x.coins<=100));
 assert.ok(new Set(first.awards.map(a=>a.coins)).size>1);
 assert.equal(customerCoins(orders.slice(1)).total,first.total-first.awards[0].coins);
});
