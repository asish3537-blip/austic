import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {scrollDestination} from "../lib/scroll-destination";
import {translated} from "../lib/ui-translations";

test("scroll shortcut targets the farther end and is disabled for short pages",()=>{
 assert.equal(scrollDestination(0,1000,1000),null);
 assert.equal(scrollDestination(0,2000,800),"bottom");
 assert.equal(scrollDestination(599,2000,800),"bottom");
 assert.equal(scrollDestination(600,2000,800),"top");
 assert.equal(scrollDestination(1200,2000,800),"top");
 assert.notEqual(translated("Go to the bottom","or"),"Go to the bottom");
 assert.notEqual(translated("Go to the bottom","hi"),"Go to the bottom");
});
test("shared utility row keeps one orders trigger and central scroll, with existing role access",()=>{
 const shared=readFileSync("components/account-navigation.tsx","utf8");
 assert.match(shared,/utility-orders[\s\S]*?<CustomerOrdersShortcut\/>[\s\S]*?utility-scroll[\s\S]*?<GoToTop revealOnScroll\/>[\s\S]*?utility-help[\s\S]*?href="\/account\/workspaces"/);
 assert.match(shared,/role!=="ADMIN"&&<Link className="utility-role-link utility-switch"/);
 assert.match(shared,/utility-switch[^>]*aria-label=\{t\("Switch role"\)\}[^>]*><AppIcon name="people"\/><\/Link>/);
 assert.match(shared,/<WorkspaceDockTriggerSlot\/>/);
 const layout=readFileSync("app/layout.tsx","utf8");
 assert.match(layout,/\{user \? <SearchVoice\/> :/);
});
test("visual plan picker retains radio eligibility and authoritative quote",()=>{
 const picker=readFileSync("components/weekly-plan-picker.tsx","utf8");
 assert.match(picker,/visual-plan-options[\s\S]*?<MealCatalogPhoto[\s\S]*?type="radio"[^>]*disabled=\{unavailable\}/);
 assert.match(picker,/quoteId:review.quote.quoteId/);
 assert.match(picker,/menu.servings<quantity/);
});

test("initial utility scroll control is hidden until the first real scroll",()=>{
 const scroll=readFileSync("components/go-to-top.tsx","utf8");
 assert.match(scroll,/if\(window\.scrollY>12\)setHasScrolled\(true\)/);
 assert.match(scroll,/if\(revealOnScroll&&\(!hasScrolled\|\|!destination\)\)return null/);
});
