import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
import {HomeCarousel} from "../components/home-carousel";
import {CustomerMenuHome} from "../components/customer-menu-home";
import {CustomerProductCard} from "../components/food-marketplace";
import {CustomerMealCard} from "../components/customer-meal-card";
import {canBrowseOrder,homeMealRows} from "../lib/customer-menu-home";
import type {CustomerKitchen,KitchenMeal} from "../lib/customer-kitchen-types";

const meal:KitchenMeal={id:"meal",menuId:"menu",name:"Dal rice",category:"VEGETARIAN",tier:"BASE",components:[],price:69,serviceDate:"2026-12-28",deliveryTime:"12:30",mealPeriod:"LUNCH",servings:2,oneTimeOnly:true};
const local:CustomerKitchen={id:"local",name:"Local Kitchen",motherName:"Cook",locality:"Kesura",city:"Bhubaneswar",rating:4.6,cuisine:"Odia",canDeliver:true,meals:[meal]};
const distant:CustomerKitchen={...local,id:"distant",name:"Distant Kitchen",city:"Cuttack",canDeliver:false,meals:[{...meal,menuId:"remote-menu",name:"Paneer lunch"}]};
const defaults={today:meal.serviceDate,kitchens:[local,distant],available:true,hasPin:true,deliveryArea:"Kesura",areaOperational:true,initialMode:"all",initialQuery:"",initialDiet:"all"};
test("menu home presents the greeting hero first, filters, real meals, Pantry and lower location",()=>{
 const weekly=[28,29,30].map(day=>({...meal,menuId:"weekly-"+day,oneTimeOnly:false,serviceDate:"2026-12-"+day}));
 const remoteWeekly=weekly.map(m=>({...m,menuId:"remote-"+m.menuId,name:"Paneer lunch"}));
 const html=renderToStaticMarkup(<CustomerMenuHome {...defaults} kitchens={[{...local,meals:weekly},{...distant,meals:remoteWeekly}]} today="2026-12-27" shortcuts={<div>LOWER SHORTCUTS</div>}><div>TEST HERO</div></CustomerMenuHome>);
 assert.ok(html.indexOf("TEST HERO")<html.indexOf("Kitchens near you"));
 assert.ok(html.indexOf("LOWER SHORTCUTS")<html.indexOf("Kitchens near you"));
 assert.match(html,/role="tablist"/);assert.match(html,/role="tab" aria-selected="true"/);assert.doesNotMatch(html,/pk-image-menu/);
 assert.match(html,/id="home-meal-tabs"/);
 assert.match(html,/<option value="99">Up to ₹99/);assert.match(html,/data-filter-value="available"/);
 assert.match(html,/account\/settings#delivery-address/);
 assert.equal((html.match(/class="menu-chip-rail menu-diet-rail pk-primary-filter-row"/g)||[]).length,1);assert.match(html,/menu-diet-mark is-veg/);assert.match(html,/menu-diet-mark is-nonveg/);
 assert.match(html,/type="search"[^>]*aria-label="Search meals and kitchens"/);
 assert.ok(html.indexOf('id="explore-tab-nearby"')<html.indexOf('id="explore-tab-subscription"'));
 assert.ok(html.indexOf('id="explore-tab-subscription"')<html.indexOf('id="explore-tab-once"'));
 assert.ok(html.indexOf('id="customer-discover-filters"')<html.indexOf('class="menu-chip-rail menu-diet-rail pk-primary-filter-row"'));
 assert.ok(html.indexOf('id="explore-tab-subscription"')<html.indexOf('class="menu-chip-rail menu-diet-rail pk-primary-filter-row"'));
 assert.ok(html.indexOf('id="recommended-menu-title"')<html.indexOf('id="customer-discover-filters"'));
 assert.match(html,/menu-first-controls pk-discovery-glass/);
 assert.ok(html.indexOf('id="customer-discover-filters"')<html.indexOf('id="customer-meal-results"'));
 assert.doesNotMatch(html,/id="recommended-kitchens"/);
 assert.ok(html.indexOf('id="earn-with-paustik"')>0);
 assert.ok(html.indexOf('id="earn-with-paustik"')>html.indexOf('id="customer-meal-results"'));
 assert.equal((html.match(/id="earn-with-paustik"/g)||[]).length,1);
 assert.match(html,/href="\/account\/workspaces\?apply=MOTHER"/);assert.match(html,/href="\/account\/workspaces\?apply=DELIVERY_AGENT"/);
 assert.match(html,/id="menu-more-filters"/);assert.match(html,/Any delivery/);
 assert.ok(html.indexOf("TEST HERO")<html.indexOf("Dal rice"));
 assert.ok(html.indexOf("Dal rice")<html.indexOf('id="home-pantry-title"'));
 assert.equal((html.match(/id="home-explore-rail"/g)||[]).length,1);
 assert.ok(html.indexOf('id="home-pantry-title"')<html.indexOf("LOWER SHORTCUTS"));
 assert.match(html,/pk-meal-layout/);assert.match(html,/data-view="list"/);assert.match(html,/pk-meal-view/);assert.match(html,/pk-meal-card-trigger/);
 assert.match(html,/1 kitchen available/);assert.match(html,/Order for today/);assert.match(html,/Meal subscription/);
 assert.match(html,/meal-period-badge/);assert.match(html,/paustik-menu-outside/);
});
test("out-of-range and no-pin menus remain visible without an add or reserve control",()=>{
 const remote=renderToStaticMarkup(<CustomerMenuHome {...defaults} initialMode="once" kitchens={[distant]} areaOperational={false}/>);
 assert.match(remote,/Outside delivery range/);assert.match(remote,/Paneer lunch/);
 assert.match(remote,/Delivery unavailable/);assert.doesNotMatch(remote,/Add to cart|Choose plan/);
 const unpinned=renderToStaticMarkup(<CustomerMenuHome {...defaults} initialMode="once" hasPin={false}/>);
 assert.match(unpinned,/Dal rice/);assert.doesNotMatch(unpinned,/Add to cart|Choose plan/);
 assert.equal(canBrowseOrder(local,false),false);assert.equal(canBrowseOrder({...local,canDeliver:undefined},true),false);
});
test("published stock is deduplicated by meal type and nearest date, not manufactured",()=>{
 const duplicate={...meal,menuId:"future",serviceDate:"2026-12-29"};
 const weekly={...meal,menuId:"plan",oneTimeOnly:false};
 const rows=homeMealRows([distant,{...local,meals:[duplicate,weekly,meal,{...meal,menuId:"sold",name:"Sold",servings:0}]}],true);
 assert.deepEqual(rows.map(r=>r.meal.menuId),["plan","menu","remote-menu"]);
 assert.equal(homeMealRows([{...local,meals:[{...meal,menuId:undefined}]}],true).length,0);
});
test("sold-out and out-of-area status stay distinct",()=>{
 assert.match(renderToStaticMarkup(<CustomerMealCard meal={{...meal,servings:0}} locale="en-IN" unavailable>Details</CustomerMealCard>),/Sold out/);
});

test("tabbed home separates one-day and weekly availability without duplicate items",()=>{
 const future:KitchenMeal={...meal,menuId:"future",name:"Future meal",serviceDate:"2026-12-29"};
 const weekly=[28,29,30].map(day=>({...meal,menuId:"plan-"+day,name:"Weekly lunch",serviceDate:"2026-12-"+day,oneTimeOnly:false}));
 const kitchens=[{...local,meals:[meal,future,...weekly]}];
 const daily=renderToStaticMarkup(<CustomerMenuHome {...defaults} initialMode="once" kitchens={kitchens}/>);
 assert.match(daily,/id="explore-tab-once"[^>]*aria-selected="true"/);
 assert.match(daily,/Dal rice/);assert.doesNotMatch(daily,/Future meal/);assert.doesNotMatch(daily,/<h3>Weekly lunch/);
 assert.equal((daily.match(/<h3>Dal rice<\/h3>/g)||[]).length,1);
 assert.doesNotMatch(daily,/home-today-rail|home-weekly-rail/);
 const plan=renderToStaticMarkup(<CustomerMenuHome {...defaults} kitchens={kitchens}/>);
 assert.match(plan,/id="explore-tab-subscription"[^>]*aria-selected="true"/);
 assert.match(plan,/Weekly lunch/);assert.match(plan,/pk-meal-card-trigger/);assert.doesNotMatch(plan,/Choose plan/);
 assert.doesNotMatch(plan,/<h3>Dal rice|<h3>Future meal/);
 const partial=renderToStaticMarkup(<CustomerMenuHome {...defaults} initialMode="subscription" kitchens={[{...local,meals:weekly.slice(0,2)}]}/>);
 assert.doesNotMatch(partial,/Choose plan/);
});

test("751018 coverage estimate shows nearby meals and a checkout confirmation rather than unavailable",()=>{
 const estimate={...local,canDeliver:false,postcodeEligible:true};
 const html=renderToStaticMarkup(<CustomerMenuHome {...defaults} initialMode="once" hasPin={false} deliveryArea="Badagada" kitchens={[estimate]}/>);
 assert.equal(canBrowseOrder(estimate,false),true);
 assert.match(html,/Kitchens near your postcode/);assert.match(html,/Confirm your map pin at checkout/);
 assert.match(html,/pk-meal-card-trigger/);assert.doesNotMatch(html,/paustik-menu-outside/);
});


test("Pantry estimated cards show full colour, cart action and map-pin note",()=>{
 const product={id:"product",name:"Mango pickle",description:null,category:"PICKLES",diet:"VEGETARIAN",price:90,unitLabel:"250 g jar",stock:8,minQuantity:1,mode:"MADE_TO_ORDER",prepMinutes:30,storage:"Refrigerate",shelfLifeHours:48,published:true,active:true,updatedAt:"2026-12-27",ingredients:[],allergens:[],kitchen:"Fixture Kitchen",locality:"Badagada",city:"Bhubaneswar",serviceable:false,deliveryAvailable:false,postcodeEligible:true};
 const html=renderToStaticMarkup(<CustomerProductCard product={product} addressId=""/>);
 assert.match(html,/Confirm map pin at checkout/);assert.match(html,/Add to cart/);assert.doesNotMatch(html,/menu-product-outside/);
 const remote=renderToStaticMarkup(<CustomerProductCard product={{...product,postcodeEligible:false}} addressId=""/>);
 assert.match(remote,/Delivery unavailable/);assert.match(remote,/menu-product-outside/);
});

 test("three-card shelf exposes its count and places accessible navigation inside the track",()=>{
 const html=renderToStaticMarkup(<HomeCarousel id="sample-rail" count={3} title="Explore meals" meal>{["A","B","C"].map(name=><article key={name}>{name}</article>)}</HomeCarousel>);
 assert.match(html,/class="pk-shelf-track"><div id="sample-rail" data-card-count="3"/);
 assert.match(html,/<\/div><div class="pk-shelf-arrows"/);
 assert.match(html,/aria-controls="sample-rail" aria-label="Previous items/);
 assert.match(html,/aria-controls="sample-rail" aria-label="Next items/);
 assert.ok(html.indexOf("<article>C</article>")<html.indexOf('class="pk-shelf-arrows"'));
 });

test("recommendations use actual orderable filtered kitchens, with no invented offers, ratings or delivery time",()=>{
 const offer={id:"",headline:"Free first delivery",text:"First eligible delivery only"};
 const unrated={...local,id:"unrated",name:"Unrated kitchen",rating:0,meals:[{...meal,menuId:"unrated-meal",name:"Upma"}]};
 const out={...distant,id:"remote",name:"Remote kitchen"};
 const html=renderToStaticMarkup(<CustomerMenuHome {...defaults} initialMode="nearby" kitchens={[local,unrated,out]} offer={offer}/>);
 const section=html.slice(html.indexOf('id="recommended-kitchens"'),html.indexOf('id="home-pantry-title"'));
 assert.match(section,/Delivery offer · if eligible/);assert.doesNotMatch(section,/pk-update-offer/);
 // Offer details are shown on opening the update dialog, not in initial SSR markup.
 assert.match(readFileSync("components/customer-update-strip.tsx","utf8"),/First eligible delivery only\. Later plan days may cost extra/);
 assert.match(section,/Local Kitchen/);assert.match(section,/Odia/);assert.match(section,/Dal rice/);assert.match(section,/4\.6/);assert.match(section,/Not rated yet/);assert.match(section,/Illustrative photo/);
 assert.match(section,/₹69/);assert.match(section,/Next meal/);assert.doesNotMatch(section,/Remote kitchen|mins/);
 assert.equal((section.match(/class="pk-nearby-kitchen-card"/g)||[]).length,2);
 const without=renderToStaticMarkup(<CustomerMenuHome {...defaults} initialMode="nearby" offer={null}/>);
 assert.doesNotMatch(without,/pk-recommend-offer|pk-kitchen-offer-tag/);
 const unavailable=renderToStaticMarkup(<CustomerMenuHome {...defaults} initialMode="nearby" available={false} offer={offer}/>);
 assert.doesNotMatch(unavailable,/id="recommended-kitchens"/);
 const filtered=renderToStaticMarkup(<CustomerMenuHome {...defaults} initialMode="nearby" initialDiet="non-vegetarian" offer={offer}/>);
 assert.doesNotMatch(filtered,/id="recommended-kitchens"/);
 const postcode=renderToStaticMarkup(<CustomerMenuHome {...defaults} initialMode="nearby" hasPin={false} kitchens={[{...local,canDeliver:false,postcodeEligible:true,distanceKm:2}]}/>);
 assert.match(postcode,/Recommended near your postcode/);assert.doesNotMatch(postcode,/~2 km/);
});

test("Near you includes an in-stock kitchen with a partial weekly menu for browsing only",()=>{
 const partial={...local,id:"partial",name:"Partial weekly kitchen",cuisine:"Odia home-style",meals:[{...meal,menuId:"partial-weekly-menu",name:"Vegetable thali",oneTimeOnly:false}]};
 const soldOut={...local,id:"sold-out",name:"Sold out kitchen",meals:[{...meal,menuId:"sold-out-menu",servings:0}]};
 const html=renderToStaticMarkup(<CustomerMenuHome {...defaults} initialMode="nearby" kitchens={[local,partial,soldOut,distant]}/>);
 const section=html.slice(html.indexOf('id="recommended-kitchens"'),html.indexOf('class="pk-soldout-menu"'));
 assert.match(section,/Partial weekly kitchen/);assert.match(section,/Odia home-style/);assert.match(section,/Vegetable thali/);
 assert.match(section,/href="\/customer\/kitchens\/partial\?mode=subscription#kitchen-subscription"/);
 assert.doesNotMatch(section,/Choose plan|Add to cart|Sold out kitchen|Distant Kitchen/);
 assert.equal((section.match(/class="pk-nearby-kitchen-card"/g)||[]).length,2);
 const unavailable=html.slice(html.indexOf('class="pk-soldout-menu"'),html.indexOf('id="menu-first-location-title"'));
 assert.match(unavailable,/Sold out kitchen/);
 assert.match(unavailable,/href="\/customer\/kitchens\/sold-out\?/);
 assert.doesNotMatch(unavailable,/Choose plan|Add to cart/);
});

test("customer meal cards distinguish non-vegetarian triangles from vegetarian and vegan circles",()=>{
 const veg=renderToStaticMarkup(<CustomerMealCard meal={meal} locale="en-IN"/>);
 const nonveg=renderToStaticMarkup(<CustomerMealCard meal={{...meal,category:"NON_VEGETARIAN"}} locale="en-IN"/>);
 const vegan=renderToStaticMarkup(<CustomerMealCard meal={{...meal,category:"VEGAN"}} locale="en-IN"/>);
 assert.match(veg,/menu-diet-mark is-veg"/);assert.match(veg,/Vegetarian/);
 assert.match(nonveg,/menu-diet-mark is-nonveg"/);assert.match(nonveg,/Non-vegetarian/);assert.doesNotMatch(nonveg,/menu-diet-mark is-veg"/);
 assert.match(vegan,/menu-diet-mark is-veg"/);assert.match(vegan,/Vegan/);
});
test("weekly note and action share the inset, non-scrolling meal modal footer",()=>{
 for(const path of ["components/customer-menu-home.tsx","components/weekly-plan-picker.tsx"]){
  const source=readFileSync(path,"utf8");
  assert.match(source,/className="pk-meal-modal-actions">[^\n]*<WeeklyMealPlanNote\/>/);
 }
 const css=readFileSync("app/workspace-postcards.css","utf8");
 assert.match(css,/catalog-detail-dialog:has\(\.catalog-meal-photo\)[^{]*\{\s*width:min\(calc\(100% - 24px\)/);
 assert.match(css,/catalog-detail-dialog>\.pk-meal-modal-actions\{\s*flex:0 0 auto/);
});

test("card theme excludes dietary symbols from the generic green tag accent",()=>{
 const theme=readFileSync("app/paustik-dark.css","utf8");
 assert.match(theme,/\.paustik-menu-tags span:not\(\.menu-diet-mark,\.pk-meal-diet,\.pk-diet-label,\.visually-hidden\)/);
 const css=readFileSync("app/workspace-postcards.css","utf8");
 assert.match(css,/\.pk-meal-diet>\.menu-diet-mark\.is-nonveg\{color:#b5293b!important;border-color:#b5293b!important/);
 assert.match(css,/\.pk-meal-diet>\.menu-diet-mark\.is-veg\{color:#187044!important;border-color:#187044!important/);
});

test("location, separate microphone and text search retain their own targets",()=>{
 const html=renderToStaticMarkup(<CustomerMenuHome {...defaults} today="2027-01-01"/>);
 const location=html.indexOf('class="pk-discovery-address"'),mic=html.indexOf('class="pk-discovery-mic"'),form=html.indexOf('class="pk-discovery-search"');
 assert.ok(location>=0&&location<mic&&mic<form);
 assert.match(html.slice(mic,form),/aria-pressed="false"/);
 const field=html.slice(form,html.indexOf("</form>",form));
 assert.match(field,/data-daily-voice=""/);
 assert.match(field,/placeholder="Search meals"/);
 assert.equal(field.match(/<button/g)?.length,1);
 assert.match(field,/type="submit"/);
});


test("IST midnight switches every single-serving surface without hiding subscription dates", async () => {
 const {indiaDate} = await import("../lib/service-windows");
 const first=indiaDate(new Date("2027-01-02T18:29:59Z"));
 const second=indiaDate(new Date("2027-01-02T18:30:00Z"));
 assert.deepEqual([first,second],["2027-01-02","2027-01-03"]);
 const singles=[
  {...meal,menuId:"today",name:"Dalma today",serviceDate:first},
  {...meal,menuId:"second",name:"Roti tomorrow",serviceDate:second},
  {...meal,menuId:"extra",name:"Released portion",serviceDate:second},
  {...meal,menuId:"sold",name:"Sold future meal",serviceDate:second,servings:0},
  {...meal,menuId:"later",name:"Two weeks later",serviceDate:"2027-01-16"}
 ];
 const plans=[3,4,5].map(d=>({...meal,name:"Plan lunch",menuId:"plan-"+d,oneTimeOnly:false,serviceDate:"2027-01-0"+d}));
 const kitchens=[{...local,meals:[...singles,...plans]}];
 const render=(today:string,initialMode="once",initialQuery="")=>renderToStaticMarkup(
   <CustomerMenuHome {...defaults} kitchens={kitchens} today={today} initialMode={initialMode} initialQuery={initialQuery}/>
 );
 const jan2=render(first),jan3=render(second);
 assert.match(jan2,/Dalma today/);
 assert.doesNotMatch(jan2,/Roti tomorrow|Sold future meal|Released portion|Two weeks later|Plan lunch/);
 assert.match(jan3,/Roti tomorrow/);
 assert.match(jan3,/Sold future meal/);
 assert.match(jan3,/Released portion/);
 assert.doesNotMatch(jan3,/Dalma today|Two weeks later/);
 assert.match(render(first,"subscription"),/Plan lunch/);
 assert.doesNotMatch(render(first,"once","tomorrow"),/Roti tomorrow/);
 assert.match(render("2027-01-04"),/No single meals available today/);
 assert.doesNotMatch(render("2027-01-04"),/Two weeks later/);
});
test("the unified filter panel owns all meal filters and the only layout toggle; no duplicate subscription entry",()=>{
 const plan=[3,4,5].map(d=>({...meal,oneTimeOnly:false,menuId:"plan-"+d,serviceDate:"2027-01-0"+d}));
 for(const initialMode of ["once","subscription"]){
  const html=renderToStaticMarkup(<CustomerMenuHome {...defaults} today="2026-12-28" initialMode={initialMode} kitchens={[{...local,meals:[meal,...plan]},distant]}><div>Hero</div></CustomerMenuHome>);
  const start=html.indexOf('id="customer-discover-filters"');
  const end=html.indexOf('id="customer-meal-results"',start);
  assert.ok(start>=0 && end>start);
  const filters=html.slice(start,end);
  assert.match(filters,/All meals/);assert.match(filters,/Breakfast/);assert.match(filters,/Lunch/);assert.match(filters,/Dinner/);
  assert.match(filters,/Any delivery/);assert.match(filters,/Delivery available/);assert.match(filters,/Delivery unavailable/);
  assert.match(filters,/Any diet/);assert.match(filters,/Non-veg/);assert.match(filters,/Price per serving/);assert.match(filters,/Sort kitchens/);
  assert.match(filters,/pk-filter-layout-row/);assert.match(filters,/aria-label="Menu layout"/);
  assert.match(filters,/pk-primary-filter-row/);assert.match(filters,/pk-secondary-filter-row/);
  assert.match(filters,/aria-label="List" title="List"/);assert.match(filters,/aria-label="Grid" title="Grid"/);
  assert.equal((html.match(/class="pk-meal-view pk-meal-view-compact"/g)||[]).length,1);
  assert.equal((html.match(/>Meal subscription<\/button>/g)||[]).length,1);
  assert.doesNotMatch(html,/class="menu-results-tools"|menu-region|aria-label="Region"/);
  assert.match(html,/class="pk-near-you-pin"/);
 }
});

test("today displays sold-out dishes without expanding a disclosure and never shows tomorrow's one-time dish",()=>{
 const sold={...meal,name:"Sold-out today",menuId:"sold-today",servings:0,serviceDate:"2027-01-02"};
 const available={...meal,name:"Available today",menuId:"today",serviceDate:"2027-01-02"};
 const tomorrow={...meal,name:"Tomorrow only",menuId:"tomorrow",serviceDate:"2027-01-03"};
 const html=renderToStaticMarkup(<CustomerMenuHome {...defaults} today="2027-01-02" initialMode="once" kitchens={[{...local,meals:[available,sold,tomorrow]}]}/>);
 assert.match(html,/Available today/);
 assert.match(html,/<details class="pk-soldout-menu" open="">/);
 assert.match(html,/Sold-out today/);
 assert.doesNotMatch(html,/Tomorrow only/);
});
