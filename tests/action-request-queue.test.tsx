import test from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {ActionRequestQueue} from "../components/action-request-queue";
import {HomeCouponCodes} from "../components/coupon-shelf";
import {homeCouponEligible} from "../lib/current-campaign";
import {readFileSync} from "node:fs";
test("numbered requests remain visible, with action dialog closed until an actionable alert",()=>{
 const items=["One","Two","Three"].map((name,i)=>({id:String(i),title:"Start cooking",detail:name,actions:[{label:"Start cooking",run:()=>{}}]}));
 const html=renderToStaticMarkup(<ActionRequestQueue items={items}/>);
 assert.match(html,/class="pk-action-number">1</);assert.match(html,/class="pk-action-number">2</);assert.match(html,/class="pk-action-number">3</);
 assert.match(html,/Three/);assert.doesNotMatch(html,/<dialog[^>]+open/);
 assert.doesNotMatch(renderToStaticMarkup(<ActionRequestQueue items={[]} />),/class="pk-action-queue"/);
});
test("coupon codes remain conditional on customer and total redemption limits and stage",()=>{
 const c={kind:"FIXED",firstOrderOnly:true,usageLimit:10,perCustomerLimit:1};
 assert.equal(homeCouponEligible(c,0,9,0),true);assert.equal(homeCouponEligible(c,1,0,0),false);
 assert.equal(homeCouponEligible(c,0,10,0),false);assert.equal(homeCouponEligible(c,0,0,1),false);
 assert.equal(homeCouponEligible({...c,kind:"DELIVERY_2",firstOrderOnly:false},1,0,0),true);
 assert.equal(homeCouponEligible({...c,kind:"DELIVERY_2",firstOrderOnly:false},0,0,0),false);
 const html=renderToStaticMarkup(<HomeCouponCodes items={[{code:"FIXTURE",kind:"FIXED",value:20,cap:20,minimum:100,endsAt:"2027-02-01T00:00:00Z"}]}/>);
 assert.match(html,/FIXTURE/);assert.match(html,/Check final eligibility at checkout/);assert.match(html,/₹100/);
});
test("new action notifications preserve server gating and map consent",()=>{
 const mother=readFileSync("components/mother-workspace.tsx","utf8");
 assert.match(mother,/o\.cod\|\|o\.paymentStatus==="CAPTURED"/);
 const requests=readFileSync("components/meal-requests.tsx","utf8");
 assert.match(requests,/r\.status==="REQUESTED"&&!r\.accepted/);assert.match(requests,/r\.status==="ACCEPTED"/);
 const map=readFileSync("components/live-delivery-map.tsx","utf8");assert.match(map,/invalidateSize/);
});
