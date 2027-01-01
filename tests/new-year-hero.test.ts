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
test("All roles can view the three seasonal postcard assets, with role-relevant first poster",()=>{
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
 assert.match(customer,/children&&<NewYearHero role="CUSTOMER" seasonal=\{seasonal\}/);
 assert.match(customer,/\{children\}/);
 assert.match(partner,/<HeroFoodVideo controlTargetId="partner-video-control"/);
 assert.doesNotMatch(partner,/data-seasonal-hero/);
 assert.match(partner,/<NewYearHero role=\{role\} seasonal=\{seasonal\}/);
 assert.match(partner,/<MarketSlides video sharedBackdrop/);
 assert.match(customer,/<\/div>\s*<\/div>\s*\{children&&<NewYearHero/);
 assert.match(partner,/<\/section>[\s\S]*?pk-partner-quick-grid[\s\S]*?<NewYearHero/);
});
test("Wide cards retain all copy, use local GIFs with static reduced-motion fallback and no external destination",()=>{
 const source=readFileSync("components/new-year-hero.tsx","utf8"),css=readFileSync("components/new-year-hero.css","utf8");
 assert.match(source,/prefers-reduced-motion: no-preference/);
 assert.match(source,/workspace-promos\//);
 assert.match(source,/cards\.map/);
 assert.match(source,/card\.title[\s\S]*?card\.subtitle/);
 assert.doesNotMatch(source,/https?:\/\//);
 assert.match(source,/href:"\/account\/workspaces\?apply=MOTHER"/);
 assert.match(source,/href:"\/account\/workspaces\?apply=DELIVERY_AGENT"/);
 assert.match(source,/role!=="ADMIN"/);
 assert.match(css,/scroll-snap-type:x mandatory/);
 assert.match(css,/--pk-promo-width:88%/);
 for(const name of ["greeting","meal","kitchen","delivery"]){
  const gif=readFileSync("public/assets/workspace-promos/hd/"+name+".gif");
  const still=readFileSync("public/assets/workspace-promos/hd/"+name+".webp");
  assert.equal(gif.subarray(0,3).toString(),"GIF");
  assert.equal(still.subarray(8,12).toString(),"WEBP");
  assert.ok(gif.length<300_000,"Legacy GIF should remain compact");
  assert.ok(gif.readUInt16LE(6)>=350&&gif.readUInt16LE(8)>=230,"GIF frames must be sharper than the previous 208px source");
  const motion=readFileSync("public/assets/workspace-promos/hd/"+name+".motion.webp");
  assert.equal(motion.subarray(8,12).toString(),"WEBP");
  assert.equal(motion.subarray(12,16).toString(),"VP8X");
  assert.ok(motion.includes(Buffer.from("ANIM"))&&motion.includes(Buffer.from("ANMF")),"Motion WebP must contain actual animation frames");
  assert.ok(motion.readUIntLE(24,3)+1>=640&&motion.readUIntLE(27,3)+1>=426,"HD animation is at least 640 × 426");
  assert.ok(motion.length<350_000,"HD motion asset should remain lightweight");
  assert.ok(still.length<150_000,"Reduced-motion artwork should remain lightweight");
 }
});
test("Customer quick shortcuts use existing tabs and internal services; active updates live outside the hero",()=>{
 const home=readFileSync("components/customer-menu-home.tsx","utf8"), page=readFileSync("app/(protected)/customer/dashboard/page.tsx","utf8");
 assert.match(home,/chooseTab\(item\.tab\)/);
 assert.match(home,/href="\/asap"/);
 assert.match(home,/href="\/scoofoo\/app"/);
 assert.match(page,/updates=\{<CustomerUpdateStrip/);
 assert.ok(home.indexOf("pk-home-hero-canvas")<home.indexOf("pk-dashboard-updates"));
});
test("Postcards have no lower navigation row but retain native swipe and keyboard access",()=>{
 const source=readFileSync("components/new-year-hero.tsx","utf8"),css=readFileSync("components/new-year-hero.css","utf8");
 assert.doesNotMatch(source,/pk-promo-controls|pk-new-year-arrow|pk-promo-dots/);
 assert.doesNotMatch(css,/pk-promo-controls|pk-new-year-arrow|pk-promo-dots/);
 assert.match(source,/tabIndex=\{0\}/);
 assert.match(source,/"ArrowLeft","ArrowRight","Home","End"/);
 assert.match(css,/overflow-x:auto/);
 assert.match(css,/scroll-snap-type:x mandatory/);
});

test("Earning postcards use the existing role workspace flow, including outside New Year",async()=>{
 const {createElement}=await import("react"),{renderToStaticMarkup}=await import("react-dom/server"),{NewYearHero}=await import("../components/new-year-hero");
 for(const role of ["CUSTOMER","MOTHER","DELIVERY_AGENT","ADMIN"] as NewYearHeroRole[]){
  for(const seasonal of [true,false]){
   const html=renderToStaticMarkup(createElement(NewYearHero,{role,seasonal}));
   assert.equal((html.match(/class="pk-promo-card /g)||[]).length,seasonal?4:3);
   assert.match(html,/From your kitchen to new beginnings/);
   assert.match(html,/Earn with ASAP Delivery/);
   if(role==="ADMIN")assert.doesNotMatch(html,/account\/workspaces/);
   else{
    assert.match(html,/href="\/account\/workspaces\?apply=MOTHER"/);
    assert.match(html,/href="\/account\/workspaces\?apply=DELIVERY_AGENT"/);
    assert.match(html,/Create or switch/);
    assert.match(html,/Join or switch/);
   }
   assert.equal((html.match(/id="earn-with-paustik"/g)||[]).length,role==="CUSTOMER"?1:0);
  }
 }
});

test("Every seasonal postcard uses a distinct animation and the team greeting, in every role",async()=>{
 const {createElement}=await import("react"),{renderToStaticMarkup}=await import("react-dom/server"),{NewYearHero}=await import("../components/new-year-hero");
 for(const role of ["CUSTOMER","MOTHER","DELIVERY_AGENT","ADMIN"] as NewYearHeroRole[]){
  const html=renderToStaticMarkup(createElement(NewYearHero,{role,seasonal:true}));
  assert.match(html,/Paustik Team/);assert.doesNotMatch(html,/Asish Moharana/);
  assert.equal(new Set([...html.matchAll(/srcSet="(\/assets\/workspace-promos\/[^"]+\.gif)"/g)].map(m=>m[1])).size,4);
  assert.match(html,/greeting\.gif/);assert.match(html,/greeting\.webp/);assert.match(html,/greeting\.motion\.webp/);
  assert.doesNotMatch(newYearPosters(role).map(p=>p.alt+" "+p.copy).join(" "),/Asish Moharana/);
 }
});

test("Postcard artwork fills the entire strip beneath legible copy and a glass scrim",()=>{
 const css=readFileSync("components/new-year-hero.css","utf8");
 assert.match(css,/\.pk-promo-visual\{position:absolute;inset:0;z-index:0/);
 assert.match(css,/\.pk-promo-copy\{position:relative;z-index:1/);
 assert.match(css,/\.pk-promo-visual::after\{[^}]+linear-gradient/);
 assert.match(css,/\.pk-promo-visual img\{[^}]+object-fit:cover/);
});

 test("Postcard HD art is preferred over GIF, and mobile keeps the compact native strip",()=>{
  const source=readFileSync("components/new-year-hero.tsx","utf8"),css=readFileSync("components/new-year-hero.css","utf8");
  assert.ok(source.indexOf('type="image/webp"')<source.indexOf('type="image/gif"'));
  assert.match(source,/width=\{768\} height=\{512\}/);
  assert.match(css,/min-height:112px/);
  assert.match(css,/object-position:right center/);
 });
