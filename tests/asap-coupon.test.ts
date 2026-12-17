import {test} from "node:test";
import assert from "node:assert/strict";
import {asapDiscount,routeCash} from "../lib/asap-coupon";
test("only eligible delivery savings apply to ASAP, with no stacking or food rewards",()=>{
 for(const kind of ["DELIVERY_2","FIXED","PERCENT"])assert.equal(asapDiscount(kind,false,20),0);
 assert.equal(asapDiscount("DELIVERY",true,20),0);
 assert.equal(asapDiscount("DELIVERY",false,50),0);
 assert.equal(asapDiscount("DELIVERY",false,10.25),1025);
});
test("rider cash due reflects a voucher only once, even after a reoffer",()=>{
 assert.equal(routeCash(49,0),49);assert.equal(routeCash(49,4900),0);
 assert.equal(routeCash(59,1025),48.75);
 assert.throws(()=>routeCash(49,5000));
});
