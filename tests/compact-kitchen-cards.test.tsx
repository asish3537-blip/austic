import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
import {AppRouterContext,type AppRouterInstance} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {KitchenDiscovery} from "../components/kitchen-discovery";
import {KitchenCardCollection,KitchenViewSwitch} from "../components/kitchen-card-collection";
import {KitchenDetailsDialog,kitchenMenuHighlights,kitchenMenuHref} from "../components/kitchen-details-dialog";
import type {CustomerKitchen,KitchenMeal} from "../lib/customer-kitchen-types";
const meal:KitchenMeal={id:"dal",menuId:"actual-menu",name:"Dal rice",category:"VEGETARIAN",tier:"BASE",components:[],price:79,serviceDate:"2026-12-22",deliveryTime:"12:30",servings:2,oneTimeOnly:true};
const kitchen:CustomerKitchen={id:"real-kitchen",name:"Mother Kitchen",motherName:"Cook Name",city:"City",locality:"Locality",cuisine:"Odia",rating:4.8,canDeliver:true,meals:[meal]};
test("live kitchen cards are compact, link to the menu, retain save and use the grid by default",()=>{
 const html=renderToStaticMarkup(<AppRouterContext.Provider value={{} as AppRouterInstance}><KitchenDiscovery kitchens={[kitchen,{...kitchen,id:"other",name:"Other Kitchen"}]} sampleKitchens={[]} hasDeliveryPin={false} deliveryArea="" available/></AppRouterContext.Provider>);
 assert.equal(html.match(/class="pk-kitchen"/g)?.length,2);
 assert.match(html,/kitchen-compact-collection kitchen-view-grid/);
 assert.match(html,/href="\/customer\/kitchens\/real-kitchen\?mode=once#kitchen-menu"/);
 assert.match(html,/View menu/);
 assert.match(html,/favorite-kitchen-compact/);
 assert.match(html,/aria-label="♡ Save this mother"/);
 assert.doesNotMatch(html,/kitchen-view-slide/);
 assert.match(html,/Browse only/);
 assert.ok(html.indexOf("kitchen-compact-collection")<html.indexOf("pk-area"));
});
test("slide view exposes native scrolling hooks and distinct previous/next controls",()=>{
 const html=renderToStaticMarkup(<KitchenCardCollection view="slide" count={2}><article>First</article><article>Second</article></KitchenCardCollection>);
 assert.match(html,/kitchen-view-slide/);assert.match(html,/Previous kitchen/);assert.match(html,/Next kitchen/);
 assert.match(html,/First/);assert.match(html,/Second/);
 const switchHtml=renderToStaticMarkup(<KitchenViewSwitch view="slide" onChange={()=>{}}/>);
 assert.match(switchHtml,/aria-pressed="true"[^>]*>[\s\S]*?Slide/);
});
test("details show authorized kitchen and menu information, preserve booking location gates and menu modes",()=>{
 const html=renderToStaticMarkup(<KitchenDetailsDialog kitchen={kitchen} hasDeliveryPin={false} mode="all" onDismiss={()=>{}}/>);
 for(const label of ["Mother Kitchen","Cook Name","Locality, City","Odia","Dal rice","₹79","Browse only","Published meals","IST","Close","View menu"])assert.ok(html.includes(label),label);
 assert.match(html,/href="\/customer\/kitchens\/real-kitchen"/);
 assert.match(html,/href="\/account\/settings#delivery-address"/);
 assert.doesNotMatch(html,/Add to order/);
 const ready=renderToStaticMarkup(<KitchenDetailsDialog kitchen={kitchen} hasDeliveryPin mode="subscription" onDismiss={()=>{}}/>);
 assert.match(ready,/Delivery available/);
 assert.match(ready,/mode=subscription#kitchen-subscription/);
 assert.doesNotMatch(ready,/href="\/account\/settings#delivery-address"/);
 assert.equal(kitchenMenuHref("a/b","once"),"/customer/kitchens/a%2Fb?mode=once#kitchen-menu");
});
test("menu highlights select actual next dates and preserve differing prices and meal periods",()=>{
 const meals=[{...meal,serviceDate:"2026-12-25"},meal,{...meal,id:"other",price:99},{...meal,id:"breakfast",mealPeriod:"BREAKFAST"}];
 const res=kitchenMenuHighlights(meals);
 assert.equal(res.length,3);assert.equal(res[0].serviceDate,"2026-12-22");assert.equal(meals[0].serviceDate,"2026-12-25");
});
test("responsive grid keeps two mobile columns and avoids expanding a single desktop card; modal scroll stays bounded",()=>{
 const css=readFileSync("app/compact-kitchen-cards.css","utf8");
 assert.match(css,/repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/\.kitchen-compact-collection > \.kitchen-compact-tile:only-child \{[\s\S]*?grid-column:auto;grid-row:auto/);
 assert.match(css,/repeat\(auto-fill,minmax\(212px,1fr\)\)/);
 assert.match(css,/scroll-snap-type:x mandatory/);
 assert.match(css,/\.kitchen-details-scroll \{overflow-y:auto/);
 assert.match(css,/max-height:calc\(100dvh - 24px\)/);
});
