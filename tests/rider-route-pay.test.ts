import {test} from "node:test";
import assert from "node:assert/strict";
import {routePay,batchPay} from "../lib/earnings-estimates";
test("solo minimum keeps larger and previously locked fares",()=>{
 assert.equal(routePay(9,false),19);assert.equal(routePay(45,false),45);
 assert.equal(routePay(49,true,49),49);assert.equal(routePay(9,false,9),9);
});
test("one base per collection, including sequential additions",()=>{
 const rows=["a","b","c"].map(id=>({id,solo:9,locked:null}));
 assert.deepEqual([...batchPay(rows,0).values()],[19,10,10]);
 assert.deepEqual([...batchPay(rows.slice(1),1).values()],[10,10]);
 rows[2].solo=39;
 assert.equal(batchPay(rows,0).get("c"),39);
 assert.deepEqual([...batchPay(rows,0)],[...batchPay(rows.reverse(),0)]);
});
import {extraAllowed,requestSchema,decisionSchema} from "../lib/extra-pay";
test("extra pay is limited by the quoted policy and an admin decision needs a request id",()=>{
 assert.equal(extraAllowed(19,41,60),true);
 for(const n of [0,-1,42,0.5])assert.equal(extraAllowed(19,n,60),false);
 const deliveryId="2a051012-413a-4a12-88c4-1eb56196bc6a";
 assert.equal(requestSchema.safeParse({deliveryId,extra:10,reason:"Long detour"}).success,true);
 assert.equal(decisionSchema.safeParse({deliveryId,approve:true}).success,false);
});