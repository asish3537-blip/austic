import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {readFileSync} from "node:fs";
import {kitchenWorkHighlights,riderWorkHighlights} from "../lib/partner-work-highlights";
import {PartnerWorkHighlights} from "../components/partner-work-highlights";

const order=(id:string,status:string,day:number)=>({id,orderNumber:"P-"+id,items:["1 × Dal rice"],customer:"Customer",status,scheduledFor:`2026-12-${day}T07:00:00.000Z`});
const rider=(id:string,deliveryStatus:string,day:number,orderStatus="CONFIRMED")=>({deliveryId:id,orderNumber:"P-"+id,items:["1 × Meal"],deliveryStatus,orderStatus,scheduledFor:`2026-12-${day}T07:00:00.000Z`});
test("kitchen highlights use open orders, nearest schedule, at most five, without mutating the input",()=>{
 const orders=[order("late","CONFIRMED",25),order("closed","DELIVERED",21),order("ready","READY_FOR_PICKUP",22),order("next","CONFIRMED",23),order("third","PREPARING",24),order("fifth","CONFIRMED",26),order("sixth","CONFIRMED",27)];
 const selected=kitchenWorkHighlights(orders);
 assert.deepEqual(selected.map(x=>x.id),["ready","next","third","late","fifth"]);
 assert.equal(orders[0].id,"late");
 const html=renderToStaticMarkup(<PartnerWorkHighlights role="MOTHER" highlights={selected}/>);
 assert.match(html,/Latest orders/);
 assert.match(html,/P-ready/);
 assert.match(html,/ready for pickup/i);
 assert.match(html,/#order-ready/);
 assert.match(html,/IST/);
 assert.match(html,/ops-updates/);
 assert.doesNotMatch(html,/aria-roledescription="slide"|<video/);
 assert.match(html,/#weekly-menu/);
 assert.doesNotMatch(html,/P-closed|P-sixth/);
});
test("rider highlights prioritize current delivery, then scheduled work; duplicate and terminal jobs are excluded",()=>{
 const jobs=riderWorkHighlights([rider("accepted","ACCEPTED",23),rider("riding","OUT_FOR_DELIVERY",22),rider("failed","FAILED",21)],[rider("riding","PLANNED",22),rider("planned","PLANNED",24)]);
 assert.deepEqual(jobs.map(x=>x.id),["riding","accepted","planned"]);
 assert.equal(jobs[2].status,"Delivery scheduled");
 const html=renderToStaticMarkup(<PartnerWorkHighlights role="DELIVERY_AGENT" highlights={jobs}/>);
 assert.match(html,/Latest deliveries/);
 assert.match(html,/#job-riding/);
 assert.match(html,/#job-planned/);
 assert.doesNotMatch(html,/P-failed|Google Maps|Accept delivery/);
});
test("empty summaries distinguish nearby work from assigned work",()=>{
 const html=renderToStaticMarkup(<PartnerWorkHighlights role="DELIVERY_AGENT" highlights={[]} available={2}/>);
 assert.match(html,/Available offers/);assert.match(html,/2<\/strong>/);assert.match(html,/#available-jobs/);
 const upcoming=renderToStaticMarkup(<PartnerWorkHighlights role="DELIVERY_AGENT" highlights={[]} upcoming={1}/>);
 assert.match(upcoming,/#scheduled-deliveries/);
 assert.match(renderToStaticMarkup(<PartnerWorkHighlights role="MOTHER" highlights={[]}/>),/To prepare/);
});
test("overview has independently sized columns, stacked mobile layout, and bounded desktop menu",()=>{
 const css=readFileSync("app/partner-work-highlights.css","utf8");
 assert.match(css,/grid-template-columns:minmax\(0,1fr\);align-items:start/);
 assert.match(css,/@media\(min-width:768px\)/);
 assert.match(readFileSync("app/premium-workspace-refresh.css","utf8"),/max-height:none;overflow:visible/);
 assert.match(css,/grid-area:auto;align-self:start/);
 const mother=readFileSync("components/mother-workspace.tsx","utf8");
 assert.match(mother,/kitchenWorkHighlights\(workspace\.orders\.filter\(o=>o\.cod\|\|o\.paymentStatus==="CAPTURED"\)\)/);
 const rider=readFileSync("components/delivery-workspace.tsx","utf8");
 assert.match(rider,/riderWorkHighlights\(jobs.assigned,jobs.planned\?\?\[\]\)/);
 assert.doesNotMatch(readFileSync("components/partner-work-highlights.tsx","utf8"),/setInterval\(|HeroFoodVideo|MarketSlides/);
});

test("Option A shows one metric per operational stage, with distinct real values and a working target",()=>{
 const html=renderToStaticMarkup(<PartnerWorkHighlights role="DELIVERY_AGENT" highlights={[]} locationStatus="Online" workMetrics={[
 {label:"Available offers",value:2,href:"#available-jobs"},
 {label:"Assigned deliveries",value:3,href:"#delivery-route",stage:"all"},
 {label:"To pick up",value:1,href:"#delivery-route",stage:"pickup"},
 {label:"To deliver",value:2,href:"#delivery-route",stage:"deliver"}
 ]}/>);
 assert.match(html,/pk-partner-metrics/);assert.match(html,/data-online="true"/);
 assert.equal((html.match(/href="#available-jobs"/g)??[]).length,1);
 assert.match(html,/<strong>1<\/strong><span>To pick up/);
 assert.match(html,/<strong>3<\/strong><span>Assigned deliveries/);
 assert.doesNotMatch(html,/pk-partner-quick-grid/);
});
