import {test} from "node:test";
import assert from "node:assert/strict";
import {routePay,batchPay} from "../lib/earnings-estimates";
test("solo minimum keeps larger and previously locked fares",()=>{
 assert.equal(routePay(9,false),29);assert.equal(routePay(45,false),45);
 assert.equal(routePay(49,true,49),49);assert.equal(routePay(9,false,9),9);
});
test("one base per collection, including sequential additions",()=>{
 const rows=["a","b","c"].map(id=>({id,solo:9,locked:null}));
 assert.deepEqual([...batchPay(rows,0).values()],[29,10,10]);
 assert.deepEqual([...batchPay(rows.slice(1),1).values()],[10,10]);
 rows[2].solo=39;
 assert.equal(batchPay(rows,0).get("c"),39);
 assert.deepEqual([...batchPay(rows,0)],[...batchPay(rows.reverse(),0)]);
});