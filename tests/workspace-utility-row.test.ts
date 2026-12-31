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
test("shared utility row starts with Home and moves branded ASAP to More, retains orders and separate right scroll with existing role access",()=>{
 const shared=readFileSync("components/account-navigation.tsx","utf8");
 assert.doesNotMatch(shared,/utility-asap/);assert.match(shared,/utility-home[\s\S]*?name="home"[\s\S]*?utility-orders[\s\S]*?<CustomerOrdersShortcut\/>/);
 assert.match(shared,/utility-scroll[\s\S]*?<GoToTop revealOnScroll\/>/);
 const dock=readFileSync("components/app-bottom-navigation.tsx","utf8");
 assert.match(dock,/href="\/account\/workspaces"/);assert.match(dock,/href="\/asap"[\s\S]*?<AsapWordmark\/>/);assert.match(dock,/destinations=\[2,1,3\]/);
 assert.match(shared,/<WorkspaceDockTriggerSlot\/>/);
 assert.ok(shared.indexOf('className="utility-help"')<shared.indexOf("<WorkspaceDockTriggerSlot/>"));
 assert.match(dock,/workspace-more-chevron/);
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
