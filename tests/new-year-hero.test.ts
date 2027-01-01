import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {newYearHeroActive,newYearPosters,type NewYearHeroRole} from "../lib/new-year-hero";

test("New Year campaign is bounded to 1–7 January 2027 IST",()=>{
 assert.equal(newYearHeroActive(new Date("2026-12-31T18:29:59Z")),false);
 assert.equal(newYearHeroActive(new Date("2026-12-31T18:30:00Z")),true);
 assert.equal(newYearHeroActive("2027-01-01"),true);
 assert.equal(newYearHeroActive(new Date("2027-01-07T18:29:59Z")),true);
 assert.equal(newYearHeroActive(new Date("2027-01-07T18:30:00Z")),false);
 assert.equal(newYearHeroActive("2027-01-08"),false);
 assert.equal(newYearHeroActive("invalid"),false);
});
test("All roles can view the three original poster assets, with role-relevant first poster",()=>{
 for(const role of ["CUSTOMER","MOTHER","DELIVERY_AGENT","ADMIN"] as NewYearHeroRole[]){
  const posters=newYearPosters(role);
  assert.equal(new Set(posters.map(p=>p.id)).size,3);
  assert.equal(posters[0].id,role==="MOTHER"?"mother-kitchen":role==="ADMIN"?"launch":"greeting");
  for(const p of posters){
   assert.ok(p.alt.length>20); const asset=readFileSync("public"+p.src);
   assert.equal(asset.subarray(0,4).toString(),"RIFF");
   assert.equal(asset.subarray(8,12).toString(),"WEBP");
  }
 }
});
test("The campaign is independent of the video and retains live highlights",()=>{
 const customer=readFileSync("components/customer-menu-home.tsx","utf8"),partner=readFileSync("components/partner-work-highlights.tsx","utf8");
 assert.match(customer,/children&&<HeroFoodVideo/);
 assert.doesNotMatch(customer,/data-seasonal-hero/);
 assert.match(customer,/seasonal&&<NewYearHero role="CUSTOMER"/);
 assert.match(customer,/\{children\}/);
 assert.match(partner,/<HeroFoodVideo controlTargetId="partner-video-control"/);
 assert.doesNotMatch(partner,/data-seasonal-hero/);
 assert.match(partner,/seasonal&&<NewYearHero role=\{role\}/);
 assert.match(partner,/<MarketSlides video sharedBackdrop/);
 assert.match(customer,/<\/div>\s*<\/div>\s*\{seasonal&&<NewYearHero/);
 assert.match(partner,/<\/section>\s*\{seasonal&&<NewYearHero/);
});
