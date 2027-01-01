import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=(path:string)=>readFileSync(path,"utf8");
test("mother workspace puts daily planning, aligned tools, today's details and delivery in requested order",()=>{
 const s=source("components/mother-workspace.tsx");
 const ordered=["<PartnerWorkHighlights","<MotherDemand",'className="dashboard-card mother-orders-panel"','className="kitchen-daily-actions"','id="today-menu"',"<KitchenDeliveryManagement",'className="pk-mother-tool-grid"'];
 const offsets=ordered.map(x=>s.indexOf(x));
 assert.ok(offsets.every((x,i)=>x>=0&&(!i||x>offsets[i-1])));
 assert.match(s,/href="#today-orders"/);
 assert.match(s,/href="#upcoming-orders"/);
 assert.match(s,/date===localToday/);
 assert.match(s,/date>localToday/);
 assert.match(s,/date<localToday/);
 assert.match(s,/revealKitchenSection\("weekly-menu"\)/);
 assert.match(s,/revealKitchenSection\("scheduled-menu"\)/);
 assert.match(s,/incomeOpen&&<PartnerIncomePanel/);
});
test("delivery modes use the existing fleet endpoint and maintain separate rider eligibility",()=>{
 const s=source("components/kitchen-delivery-management.tsx");
 assert.match(s,/type="radio"[^>]*checked=\{!data.ownFleet\}[^\n]*action:"fleet",ownFleet:false/);
 assert.match(s,/type="radio"[^>]*checked=\{data.ownFleet\}[^\n]*action:"fleet",ownFleet:true/);
 assert.match(s,/r.own===Boolean\(selection.ownFleet\)/);
 assert.match(s,/data\?.riders.filter\(r=>!data.ownFleet\|\|r.own\)/);
 assert.match(s,/min="9"/);
 assert.match(s,/maximum five meal units/);
 assert.match(source("app/api/mother/menu/route.ts"),/kitchen: \{ ownFleet:mother.kitchen.ownFleet/);
});
