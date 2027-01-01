import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
import {googleDirectionsEmbedUrl} from "../lib/google-maps";
import {OrderUpdateCard} from "../components/order-update-card";
import {CAROUSEL_ROTATION_MS,nextCarouselSlide} from "../components/use-carousel-rotation";

test("three-second rotation wraps from final slide and respects reduced-motion / visibility guard",()=>{
 assert.equal(CAROUSEL_ROTATION_MS,3000);
 assert.deepEqual([0,1,2,3,4].map(i=>nextCarouselSlide(i,5)),[1,2,3,4,0]);
 assert.equal(nextCarouselSlide(0,0),0);
 const hook=readFileSync("components/use-carousel-rotation.ts","utf8");
 assert.match(hook,/document.hidden/);assert.match(hook,/motion.matches/);assert.match(hook,/pointer\|\|focused/);
 assert.match(readFileSync("components/hero-food-video.tsx","utf8"),/playing&&!userPaused\?"is-playing"/);
});
test("road map URL requires key and real valid scoped coordinates; no geocoding key reuse",()=>{
 const origin={latitude:20.1,longitude:85.2},destination={latitude:20.2,longitude:85.3};
 assert.equal(googleDirectionsEmbedUrl(destination,origin),null);
 assert.equal(googleDirectionsEmbedUrl(destination,{latitude:91,longitude:1},"fixture-key"),null);
 const url=new URL(googleDirectionsEmbedUrl(destination,origin,"fixture-key")!);
 assert.equal(url.origin,"https://www.google.com");assert.equal(url.pathname,"/maps/embed/v1/directions");
 assert.equal(url.searchParams.get("origin"),"20.100000,85.200000");assert.equal(url.searchParams.get("destination"),"20.200000,85.300000");
});
test("customer order update leads with tracking, displays details and all plan days before feedback",()=>{
 const html=renderToStaticMarkup(<OrderUpdateCard customer order={{orderNumber:"PS-DEMO",status:"OUT_FOR_DELIVERY",paymentStatus:"CAPTURED",scheduledFor:"2027-01-02T06:00:00Z",kitchenName:"Sample Kitchen",total:"₹100",items:[{mealName:"Sample meal",quantity:1}]}} href="/customer/orders" tracking={<p>Tracking view</p>} deliveryDetails={<p>Delivery details demo</p>} planSummary={<p>Five plan days demo</p>} feedback={<p>Feedback demo</p>}/>);
 assert.ok(html.indexOf("Tracking view")<html.indexOf("Delivery details demo"));
 assert.ok(html.indexOf("Five plan days demo")<html.indexOf("Feedback demo"));
 assert.ok(html.includes("India’s neighborhood kitchen app"));
});
test("combined booking queries real offer eligibility on quote; popup consumes only shown action",()=>{
 assert.match(readFileSync("lib/combined-booking.ts","utf8"),/offers:await availableCheckoutOffers\(tx,user.id,r.summary.food\/100,r.summary.delivery\/100\)/);
 const queue=readFileSync("components/action-request-queue.tsx","utf8");
 assert.match(queue,/node.showModal\(\);seen.add\(current.id\)/);
 assert.doesNotMatch(queue,/items.forEach\(item=>seen.add/);
});

import {groupKitchenTrips} from "../lib/kitchen-trip-display";
test("presentation groups kitchen visits without changing authoritative per-trip fees or totals",()=>{
 const trips=[{id:"a",kitchen:"First",fee:900},{id:"b",kitchen:"Second",fee:1900},{id:"c",kitchen:"First",fee:900}];
 const grouped=groupKitchenTrips(trips,x=>x.kitchen,x=>x.kitchen);
 assert.deepEqual(grouped.map(g=>[g.name,g.trips.map(t=>t.id)]),[["First",["a","c"]],["Second",["b"]]]);
 assert.equal(grouped.flatMap(g=>g.trips).reduce((sum,t)=>sum+t.fee,0),3700);
 assert.deepEqual(trips.map(t=>t.id),["a","b","c"]);
});
