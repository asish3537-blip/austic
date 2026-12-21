import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
import {KitchenDiscovery} from "../components/kitchen-discovery";
import {AppRouterContext,type AppRouterInstance} from "next/dist/shared/lib/app-router-context.shared-runtime";
import type {ReactNode} from "react";
import {OfferHero} from "../components/offer-hero";
import type {CustomerKitchen} from "../lib/customer-kitchen-types";

const kitchen:CustomerKitchen={
 id:"kitchen-single",name:"Published Kitchen",motherName:"Cook",city:"City",locality:"Locality",
 cuisine:"Odia",rating:4.6,canDeliver:true,meals:[{id:"meal",menuId:"menu",name:"Dal rice",category:"VEGETARIAN",
 tier:"BASE",components:[],price:99,serviceDate:"2026-12-24",deliveryTime:"12:30",servings:2,oneTimeOnly:true}]
};
const renderDiscovery=(node:ReactNode)=>renderToStaticMarkup(<AppRouterContext.Provider value={{} as AppRouterInstance}>{node}</AppRouterContext.Provider>);
const discoveryProps={kitchens:[kitchen],sampleKitchens:[],deliveryArea:"",available:true};
test("customer landing starts with the greeting carousel and services, then active orders, discovery and final area check",()=>{
 const page=readFileSync("app/(protected)/customer/dashboard/page.tsx","utf8");
 const greeting=page.indexOf('<OfferHero greeting='),discovery=page.indexOf("<KitchenDiscovery homeLayout"),orders=page.indexOf('<section className="customer-recent-orders'),services=page.indexOf('className="storefront-entry customer-service-shortcuts"'),area=page.indexOf("<KitchenAreaCheck always");
 assert.ok(greeting>0&&greeting<services&&services<orders&&orders<discovery&&discovery<area);
 assert.doesNotMatch(page,/email-preferences/);
 assert.match(page,/const mode=params.mode==="once"\?"once":params.mode==="subscription"\?"subscription":"all"/);
 assert.equal(page.match(/<KitchenDiscovery /g)?.length,1);
});
test("home quick browse renders actual nearby cards first, then opens full browse and leaves postcode panel to the page footer",()=>{
 const html=renderDiscovery(<KitchenDiscovery {...discoveryProps} hasDeliveryPin homeLayout/>);
 assert.match(html,/Kitchens near you/);
 assert.ok(html.indexOf("Published Kitchen")<html.indexOf("customer-browse-kitchens"));
 assert.doesNotMatch(html,/class="pk-area"|class="kitchen-search"/);
 const browseOnly=renderDiscovery(<KitchenDiscovery {...discoveryProps} hasDeliveryPin={false} homeLayout/>);
 assert.match(browseOnly,/Browse only/);
 const search=renderDiscovery(<KitchenDiscovery {...discoveryProps} hasDeliveryPin homeLayout initialQuery="Dal"/>);
 assert.match(search,/class="kitchen-search"/);
});
test("all real kitchen cards precede postcode checks; no delivery pin means browse only",()=>{
 const html=renderDiscovery(<KitchenDiscovery {...discoveryProps} hasDeliveryPin={false}/>);
 assert.match(html,/Published Kitchen/);
 assert.match(html,/Browse only/);
 const card=html.indexOf('class="kitchen-result-card'),area=html.indexOf('class="pk-area"');
 assert.ok(card>0&&area>card);
 assert.match(html,/location-check-action" href="\/account\/settings#delivery-address"/);
 assert.match(html,/Check postcode &amp; location/);
 assert.match(html,/Postal PIN code/);
 assert.doesNotMatch(html,/Add to order/);
 assert.match(html,/<option value="once">Order a Meal/);
 assert.match(html,/<option value="subscription">Meal Plans/);
 assert.match(html,/Meal period/);
});
test("explicit order modes remain available and unverified location never offers direct meal checkout",()=>{
 const html=renderDiscovery(<KitchenDiscovery {...discoveryProps} hasDeliveryPin={false} initialMode="once"/>);
 assert.doesNotMatch(html,/Add to order/);
 assert.match(html,/Check delivery address/);
 const noCoverage=renderDiscovery(<KitchenDiscovery {...discoveryProps} kitchens={[]} hasDeliveryPin={true} areaOperational={false}/>);
 assert.match(noCoverage,/Check postcode availability/);
 const withPin=renderDiscovery(<KitchenDiscovery {...discoveryProps} hasDeliveryPin={true}/>);
 assert.match(withPin,/Published Kitchen/);
 assert.doesNotMatch(withPin,/class="pk-area"/);
 const subscription=renderDiscovery(<KitchenDiscovery {...discoveryProps} hasDeliveryPin={true} initialMode="subscription"/>);
 assert.doesNotMatch(subscription,/class="kitchen-result-card/);
});
test("hero's browse action preserves the default all-kitchens view and location button has no underline",()=>{
 const html=renderToStaticMarkup(<OfferHero kitchen={null} newKitchen={null} order={null} notice={null} offer={null} extra={[]} available hasPin mode="all"/>);
 assert.match(html,/\/customer\/dashboard\?mode=all#customer-discover/);
 const css=readFileSync("app/customer-discovery-priority.css","utf8");
 assert.match(css,/\.pk-area > a\.location-check-action[\s\S]*?text-decoration:none !important/);
 assert.match(css,/\.compact-discovery-filters[\s\S]*?display:flex;flex-wrap:wrap/);
});
