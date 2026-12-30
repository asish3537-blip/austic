import test from "node:test";
import assert from "node:assert/strict";
import {scheduled,mondayOf,nextEmptyMonday,hasOwnRider} from "../lib/kitchen-preflight";
import config from "../next.config";
test("a matching dish under another ID still conflicts in the same slot",()=>{
 const dish={mealId:"a",name:"Dal  rice",mealPeriod:"LUNCH"};
 const slots=[{...dish,mealId:"b",name:" dal Rice ",serviceDate:"2027-01-01"}];
 assert.ok(scheduled(dish,slots,["2026-12-31","2027-01-01"]));
 assert.ok(!scheduled({...dish,mealPeriod:"DINNER"},slots,["2027-01-01"]));
 assert.ok(!scheduled(dish,slots,["2026-12-31"]));
});
test("a Sunday meal blocks the entire week across New Year",()=>{
 const week=mondayOf(new Date("2027-01-03T00:00:00Z"));
 assert.equal(week,"2026-12-28");
 assert.equal(nextEmptyMonday("2026-12-20","2026-12-27",[week,"2027-01-04"]),"2027-01-11");
 assert.equal(nextEmptyMonday("2026-12-20","2026-12-28",[]),"2026-12-28");
 assert.equal(nextEmptyMonday("2026-12-19","2026-12-27",[]),"");
});
test("own delivery requires one approved kitchen rider",()=>{
 assert.equal(hasOwnRider([{own:false,approved:true},{own:true,approved:false}]),false);
 assert.equal(hasOwnRider([{own:true,approved:true}]),true);
});
test("only the downloads directory redirects, preserving APK URLs",async()=>{
 assert.deepEqual(await config.redirects?.(),[{source:"/downloads",destination:"/install",permanent:false}]);
});
