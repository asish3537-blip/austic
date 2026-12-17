import {test} from "node:test";
import assert from "node:assert/strict";
import {startOfIndiaDay,lastSignIn,summarizeActivity} from "../lib/audience-activity";

test("India signup day rolls at midnight IST even across years",()=>{
 assert.equal(startOfIndiaDay(new Date("2026-12-31T18:29:59Z")).toISOString(),"2026-12-30T18:30:00.000Z");
 assert.equal(startOfIndiaDay(new Date("2026-12-31T18:30:00Z")).toISOString(),"2026-12-31T18:30:00.000Z");
});
test("Last sign-in uses a newer session or recorded login, never invents one",()=>{
 const first=new Date(0),second=new Date(5000);
 assert.equal(lastSignIn(null),null);
 assert.equal(lastSignIn(null,first),first);
 assert.equal(lastSignIn(first,second),second);
 assert.equal(lastSignIn(second,first),second);
});
test("A cancelled order counts as placed but never delivered, totals stay separate",()=>{
 const counts=summarizeActivity([
 {customerId:"a",status:"DELIVERED",_count:{_all:2}},
 {customerId:"a",status:"CANCELLED",_count:{_all:1}},
 {customerId:"b",status:"PREPARING",_count:{_all:1}}]);
 assert.deepEqual(counts.get("a"),{placed:3,delivered:2});
 assert.deepEqual(counts.get("b"),{placed:1,delivered:0});
 assert.equal(counts.has("no-history"),false);
});
