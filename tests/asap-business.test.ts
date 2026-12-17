import {test} from "node:test";
import assert from "node:assert/strict";
import {businessSlot,businessConflict,businessFee} from "../lib/asap-business";
test("outsourced business service fee is five rupees plus ten percent in paise",()=>{
 assert.equal(businessFee(49),990);
 assert.equal(businessFee(59),1090);
 assert.equal(businessFee(299),3490);
 for(const n of [0,-1,49.2,NaN,300])assert.throws(()=>businessFee(n));
});
test("optional business shifts use IST and close on the minute",()=>{
 for(const [time,expected] of Object.entries({"13:59":null,"14:00":"businessAfternoon","16:59":"businessAfternoon","17:00":null,"20:29":null,"20:30":"businessEvening","21:59":"businessEvening","22:00":null}))
 assert.equal(businessSlot(new Date("2026-12-18T"+time+":00+05:30")),expected);
 assert.equal(businessConflict(new Date(0)).order.scheduledFor.lte.getTime(),3600000);
});
