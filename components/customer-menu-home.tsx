"use client";
import {useMealSearchVoice} from "./use-meal-search-voice";
import {MealQuantity} from "./meal-quantity";
import Link from "next/link";
import {AppIcon} from "./app-icon";
import {AsapWordmark} from "./asap-delivery-brand";
import {ScoofooWordmark} from "./scoofoo-wordmark";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {CustomerMealCard} from "./customer-meal-card";
import {CatalogDetail} from "./catalog-detail";
import {MealCatalogPhoto,CatalogMealFacts} from "./catalog-meal";
import {MenuResultsTools} from "./menu-results-tools";
import {indiaDate} from "@/lib/service-windows";
import {WeeklyMealPlanNote,type MealLayout} from "./meal-layout";
import {useCustomerCart} from "./customer-cart-provider";
import {useUiLanguage} from "./ui-language";
import {filterCustomerKitchens} from "@/lib/customer-discovery-filters";
import {canBrowseOrder,homeMealRows,visibleOnMenuDay,cuisineRegion} from "@/lib/customer-menu-home";
import type {CustomerKitchen} from "@/lib/customer-kitchen-types";
import {subscriptionDayCount,MIN_SUBSCRIPTION_DAYS} from "@/lib/subscription-availability";
import {HeroFoodVideo} from "./hero-food-video";
import {NewYearHero} from "@/components/new-year-hero";
import {newYearHeroActive} from "@/lib/new-year-hero";
import {HomePantry} from "./food-marketplace";
import {HomeCouponCodes,type CouponCard} from "./coupon-shelf";
import "@/lib/workspace-refinement-copy";
import {CustomerDiscoveryShelf,nearbyKitchenRecommendations,type DiscoveryOffer} from "./customer-discovery-shelf";

export function CustomerMenuHome({kitchens:catalogue,hasPin,available,areaOperational,deliveryArea,initialMode,initialQuery,initialDiet,today,offer=null,coupons=null,shortcuts,updates,children}:{kitchens:CustomerKitchen[];hasPin:boolean;available:boolean;areaOperational?:boolean|null;deliveryArea:string;initialMode:string;initialQuery:string;initialDiet:string;today?:string;offer?:DiscoveryOffer|null;coupons?:CouponCard[]|null;shortcuts?:ReactNode;updates?:ReactNode;children?:ReactNode}){
 const {t,locale,language}=useUiLanguage(),cart=useCustomerCart();
 const [mealView,setMealView]=useState<MealLayout>("list");
 const day=today??indiaDate();
 const [region,setRegion]=useState("");
 const kitchens=catalogue.map(k=>({...k,meals:k.meals.filter(m=>visibleOnMenuDay(m,day))})).filter(k=>k.meals.length);
 const seasonal=Boolean(children)&&newYearHeroActive(today);
 const [mode,setMode]=useState(initialMode==="nearby"?"all":initialMode),[query,setQuery]=useState(initialQuery),[diet,setDiet]=useState(initialDiet),[period,setPeriod]=useState("ALL"),[sort,setSort]=useState("nearest"),[maxPrice,setMaxPrice]=useState(0),[delivery,setDelivery]=useState("all");
 const tabs=["nearby","subscription","once"] as const;
 type ExploreTab=(typeof tabs)[number];
 const [exploreTab,setExploreTab]=useState<ExploreTab>(initialMode==="once"?"once":initialMode==="nearby"?"nearby":"subscription");
 const {talk,stopVoice,voiceNote,searchInput,listening}=useMealSearchVoice(language,setQuery);
 const moreFilters=useRef<HTMLDetailsElement>(null),[moreOpen,setMoreOpen]=useState(false);
 useEffect(()=>{
  function openMore(){if(window.location.hash==="#menu-more-filters"&&moreFilters.current){moreFilters.current.open=true;moreFilters.current.scrollIntoView({block:"nearest"});}}
  openMore();window.addEventListener("hashchange",openMore);return()=>window.removeEventListener("hashchange",openMore);
 },[]);
 const nearby=kitchens.filter(k=>canBrowseOrder(k,hasPin));
 const candidates=delivery==="available"?nearby:delivery==="unavailable"?kitchens.filter(k=>!canBrowseOrder(k,hasPin)):kitchens;
 const regions=[...new Set(kitchens.map(k=>cuisineRegion(k.cuisine)).filter(Boolean))].sort();
 const regional=region?candidates.filter(k=>cuisineRegion(k.cuisine)===region):candidates;
 const matches=filterCustomerKitchens(regional,{query,diet,period,cuisine:"",savedOnly:false,maxPrice:maxPrice||Infinity,sort,mode,showPartialPlans:true});
 const availablePlanDays=(kitchenId:string,mealPeriod?:string)=>subscriptionDayCount(kitchens.find(k=>k.id===kitchenId)?.meals??[],mealPeriod??"LUNCH");
 const rows=homeMealRows(matches,hasPin,sort).filter(({kitchen,meal})=>mode!=="subscription"||availablePlanDays(kitchen.id,meal.mealPeriod)>=MIN_SUBSCRIPTION_DAYS);
 // Nearby is a kitchen directory: show published, in-stock menus even when a weekly plan is not yet long enough. The kitchen page still enforces plan eligibility.
 const recommendedRows=nearbyKitchenRecommendations(rows,hasPin,sort==="nearest");
 const pantryVisible=(mode==="all"||mode==="pantry")&&period==="ALL"&&delivery==="all";
 const chooseTab=(value:ExploreTab)=>{setExploreTab(value);if(value==="nearby"){setRegion("");setMode("all");}else if(mode!=="all")setMode(value);};
 const activeTab=mode==="once"||mode==="subscription"?mode:exploreTab;
 // Sold-out published dishes remain discoverable, but never count as available
 // meals or plan days and never expose a purchase action.
 const soldOutKitchens=filterCustomerKitchens(regional.map(k=>({...k,meals:k.meals.filter(m=>m.servings===0&&(activeTab==="nearby"||(activeTab==="once"?m.oneTimeOnly:!m.oneTimeOnly)))})),{query,diet,period,cuisine:"",savedOnly:false,maxPrice:maxPrice||Infinity,sort,mode:"all",showPartialPlans:true});

 const clear=()=>{stopVoice();setRegion("");if(mode==="pantry")setMode("all");setQuery("");setDiet("all");setPeriod("ALL");setSort("nearest");setMaxPrice(0);setDelivery("all");};
 const status=!available?"Delivery availability unavailable":!hasPin&&nearby.length?"Kitchens near your postcode":!hasPin&&areaOperational===true?"No nearby meal menus available right now":!hasPin&&areaOperational===false?"Outside delivery range":!hasPin?"Check postcode & location":nearby.length?(nearby.length===1?"1 kitchen available":"{count} kitchens available"):areaOperational===false?"Outside delivery range":"No nearby meal menus available right now";
 const chip=(value:string,label:string,current:string,change:(v:string)=>void,group="order")=><button data-filter-group={group} data-filter-value={value} type="button" key={value} aria-pressed={current===value} onClick={()=>{change(value);}}><span className="menu-chip-content">{group==="diet"&&value!=="all"&&<span className={"menu-diet-mark "+(value==="vegetarian"?"is-veg":"is-nonveg")} aria-hidden="true"/>}{t(label)}</span></button>;
 // Switch the already-loaded catalogue locally; retain partial weekly menus for browsing in All mode.
 const dailyRows=rows.filter(({meal})=>meal.oneTimeOnly);
 const weeklyRows=rows.filter(({meal})=>!meal.oneTimeOnly);
 const exploreRows=activeTab==="subscription"?weeklyRows:dailyRows;
 const dishPicks=new Map<string,(typeof rows)[number]["meal"]>();
 if(available&&!query&&mode!=="pantry"&&activeTab!=="nearby"){
  for(const {meal,kitchen} of exploreRows){
   const name=meal.name.trim().toLowerCase();
   if(name&&meal.servings>0&&meal.menuId&&canBrowseOrder(kitchen,hasPin)&&!dishPicks.has(name))dishPicks.set(name,meal);
   if(dishPicks.size===8)break;
  }
 }
 const sectionLabel=activeTab==="once"?"Order for today":activeTab==="subscription"?"Meal subscription":"Near you";
 const emptyMeals=<p role="status">{t(!available?"Kitchen availability is temporarily unavailable":activeTab==="once"&&!kitchens.some(k=>k.meals.some(m=>m.oneTimeOnly&&m.servings>0))?"No single meals available today":kitchens.length?"No meals match these filters":"No published meals yet")} <button type="button" className="plain-button" onClick={clear}>{t("Clear filters")}</button></p>;
 const mealCard=({kitchen,meal}:(typeof rows)[number])=>{
     const orderable=canBrowseOrder(kitchen,hasPin),daily=Boolean(meal.oneTimeOnly),planDays=availablePlanDays(kitchen.id,meal.mealPeriod),planReady=planDays>=MIN_SUBSCRIPTION_DAYS;
     const line=cart?.lines.find(l=>l.kind==="meal"&&l.id===meal.menuId);
     const href="/customer/kitchens/"+encodeURIComponent(kitchen.id)+"?"+new URLSearchParams(daily?{mode:"once",day:meal.serviceDate}:{mode:"subscription",draftPeriod:meal.mealPeriod??"LUNCH"}).toString()+(daily?"#kitchen-menu":"#kitchen-subscription");
     const action=()=>!orderable||(!daily&&!planReady)?<Link className="menu-browse-link" href={href}>{t("View menu →")}</Link>:!daily?<Link className="button paustik-order-action" href={href}>{t("Choose plan")}</Link>:line?<><MealQuantity id={line.id} stock={meal.servings}/><Link className="button paustik-order-action" href="/customer/cart">{t("View cart")} →</Link></>:<button type="button" className="button paustik-order-action" disabled={!cart?.ready||!meal.menuId||meal.servings<1||cart.lines.length>=50} onClick={()=>cart?.add({kind:"meal",id:meal.menuId!,name:meal.name,kitchen:kitchen.name,kitchenId:kitchen.id,tier:meal.tier,mealPeriod:meal.mealPeriod,serviceDate:meal.serviceDate,deliveryTime:meal.deliveryTime,price:meal.price,deliveryEstimate:meal.deliveryEstimate,deliveryContribution:meal.deliveryContribution,quantity:1,min:1,max:Math.min(5,meal.servings)})}>{t("Add to cart")}</button>;
     return <CustomerMealCard key={kitchen.id+":"+meal.menuId+":"+daily} meal={meal} locale={locale} compactHome unavailable={!orderable} inCart={Boolean(line)}
       detail={<CatalogDetail title={t(meal.name)} wholeCard>{()=><><CatalogMealFacts meal={meal} locale={locale} sample={false}/><div className="pk-meal-modal-actions">{!daily&&<WeeklyMealPlanNote/>}{action()}</div></>}</CatalogDetail>}>
      <span className="menu-first-kitchen">{kitchen.name} · {kitchen.locality||kitchen.city}</span>
      {!daily&&planReady&&<span className="menu-first-kind">{[3,5,7].filter(n=>n<=planDays).join(" / ")} {t("days")}</span>}
     </CustomerMealCard>;
 };
 return <div className="menu-first-home" id="customer-discover">
  <div className="pk-home-fold">
  <div className="pk-home-hero-canvas">
   {children&&<HeroFoodVideo/>}
  <div className="pk-home-discovery-hero">
   <div className="pk-discovery-tools">
    <Link className="pk-discovery-address" href="/account/settings#delivery-address" aria-label={t("Delivery location")+(deliveryArea?": "+deliveryArea:"")} title={deliveryArea||t("Set delivery address")}>
     <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M20 10c0 5-8 10-8 10S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>
     <span><small>{t("Delivery location")}</small><strong>{deliveryArea||t("Set delivery address")}</strong></span>
    </Link>
    <button type="button" className="pk-discovery-mic" aria-label={t("Search Paustik by voice")} aria-pressed={listening} onClick={talk}><svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-3 0h6"/></svg></button>
    <form className="pk-discovery-search" role="search" onSubmit={e=>{e.preventDefault();(e.currentTarget.querySelector("input") as HTMLInputElement|null)?.blur();document.getElementById(mode==="pantry"?"home-pantry-title":"customer-discover-filters")?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});}}>
     <input ref={searchInput} data-daily-voice="" type="search" aria-label={t("Search meals and kitchens")} placeholder={t("Search meals")} value={query} onChange={e=>{stopVoice();setQuery(e.target.value.slice(0,100));}} maxLength={100}/>
     <button type="submit" aria-label={t("Search")}><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg></button>
    </form>
    {voiceNote&&<small role="status" className="pk-mic-note">{t(voiceNote)}</small>}
   </div>
   {children}
  </div>
  </div>
  {children&&<NewYearHero role="CUSTOMER" seasonal={seasonal}/>}
  </div>
  {children&&<nav className="pk-quick-grid" aria-label={t("Customer shortcuts")}>
    {([{tab:"nearby",label:"Near you",icon:"route"},{tab:"subscription",label:"Meal subscription",icon:"calendar"},{tab:"once",label:"Order for today",icon:"meal"}] as const).map(item=><button type="button" key={item.tab} aria-pressed={activeTab===item.tab} onClick={()=>{chooseTab(item.tab);document.getElementById("customer-discover-filters")?.scrollIntoView({block:"start"});}}><span className="pk-quick-icon"><AppIcon name={item.icon}/></span><span>{t(item.label)}</span></button>)}
    <Link href="/asap" aria-label={t("ASAP Delivery")}><span className="pk-quick-icon pk-quick-brand" aria-hidden="true"><AsapWordmark/></span><span>{t("Delivery")}</span></Link>
    <Link href="/scoofoo/app" aria-label="SCOFOO"><span className="pk-quick-icon pk-quick-brand" aria-hidden="true"><ScoofooWordmark compact/></span><span>SCOFOO</span></Link>
  </nav>}
  {updates&&<div className="pk-dashboard-updates">{updates}</div>}
  <section id="customer-discover-filters" className="menu-first-controls pk-discovery-glass" aria-label={t("Filters")}>
   <div className="menu-chip-rail menu-diet-rail" tabIndex={0} role="group" aria-label={t("Meal preference")}>
    <button type="button" className="menu-more-chip" aria-controls="menu-more-filters" aria-expanded={moreOpen} onClick={()=>{if(moreFilters.current){moreFilters.current.open=!moreFilters.current.open;if(moreFilters.current.open)moreFilters.current.scrollIntoView({block:"nearest"});}}}><span className="menu-chip-content"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14"/><circle cx="7" cy="5" r="2" fill="currentColor"/><circle cx="13" cy="10" r="2" fill="currentColor"/><circle cx="9" cy="15" r="2" fill="currentColor"/></svg>{t("Filters")} <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d={moreOpen?"m4 10 4-4 4 4":"m4 6 4 4 4-4"}/></svg></span></button>
    {["all","vegetarian","non-vegetarian"].map((v,i)=>chip(v,["Any diet","Veg","Non-veg"][i],diet,setDiet,"diet"))}
    {mode!=="pantry"&&<button type="button" data-filter-group="delivery" data-filter-value="available" aria-pressed={delivery==="available"} onClick={()=>setDelivery(delivery==="available"?"all":"available")}><span className="menu-chip-content">{t("Nearby")}</span></button>}
    {chip("all","Meals",mode==="pantry"?"pantry":"all",setMode)}
    {chip("pantry","Paustik Pantry",mode,v=>{setMode(v);setRegion("");setPeriod("ALL");setDelivery("all");})}
    <button type="button" data-filter-group="price" data-filter-value="99" aria-pressed={maxPrice===99} onClick={()=>setMaxPrice(maxPrice===99?0:99)}><span className="menu-chip-content">{t("Up to ₹99")}</span></button>
   </div>
   <div className="pk-home-meal-tabs" id="home-meal-tabs">{mode!=="pantry"&&<div className="menu-explore-tabs" role="tablist" aria-label={t("Order type")}>
     {tabs.map((value,i)=><button key={value} id={"explore-tab-"+value} type="button" role="tab" aria-selected={activeTab===value} aria-controls="home-explore-panel" tabIndex={activeTab===value?0:-1} onClick={()=>chooseTab(value)} onKeyDown={e=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;e.preventDefault();const next=tabs[e.key==="Home"?0:e.key==="End"?tabs.length-1:(i+(e.key==="ArrowLeft"?tabs.length-1:1))%tabs.length];chooseTab(next);document.getElementById("explore-tab-"+next)?.focus();}}>{value==="nearby"&&<svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>}{t(value==="subscription"?"Meal subscription":value==="nearby"?"Near you":"Order for today")}</button>)}
    </div>}</div>
   {query&&mode==="pantry"&&<div className="menu-search-context"><span>{t("Search")}: {query}</span><button type="button" onClick={()=>{setQuery("");}}>{t("Clear")}</button></div>}
   <details className="menu-first-more" id="menu-more-filters" ref={moreFilters} onToggle={e=>setMoreOpen(e.currentTarget.open)}><summary className="visually-hidden">{t("More filters")}</summary><div>
    {mode!=="pantry"&&<div className="menu-extra-filter-groups">
    <div className="menu-chip-rail" role="group" aria-label={t("Meal period")}>{["ALL","BREAKFAST","LUNCH","DINNER"].map((v,i)=>chip(v,["All meals","Breakfast","Lunch","Dinner"][i],period,setPeriod,"period"))}</div>
    <div className="menu-chip-rail" role="group" aria-label={t("Delivery")}>{["all","available","unavailable"].map((v,i)=>chip(v,["Any delivery","Delivery available","Delivery unavailable"][i],delivery,setDelivery,"delivery"))}</div>
    </div>}
    <div className="menu-filter-fields"><label>{t("Price per serving")}<select value={maxPrice} onChange={e=>{setMaxPrice(Number(e.target.value));}}><option value={0}>{t("Any price")}</option><option value={79}>{t("Up to ₹79")}</option><option value={99}>{t("Up to ₹99")}</option></select></label>
    {mode!=="pantry"&&<label>{t("Sort kitchens")}<select value={sort} onChange={e=>{setSort(e.target.value);}}><option value="nearest">{t("Nearest first")}</option><option value="rating">{t("Highest rated")}</option><option value="price">{t("Lowest meal price")}</option></select></label>}
    </div><div className="menu-filter-actions"><button type="button" onClick={clear}>{t("Clear filters")}</button><button type="button" onClick={()=>{if(moreFilters.current)moreFilters.current.open=false;}}>{t("Close")}</button></div>
   </div></details>
  </section>
  <HomeCouponCodes items={coupons}/>
  {mode!=="pantry"&&<section id="customer-meal-results" className="kitchen-discovery menu-first-results" aria-labelledby="home-explore-title">
    <h2 id="home-explore-title" className="menu-explore-title">{t("Recommended menu")}</h2>
    {activeTab!=="nearby"&&!hasPin&&nearby.length>0&&<p className="menu-location-description"><span>{t("Meals near your postcode. Confirm your map pin at checkout.")}</span></p>}
    {dishPicks.size>1&&<div className="pk-dish-picks" role="group" aria-label={t("Search meals")}>
     {[...dishPicks].map(([key,meal])=><button key={key} type="button" onClick={()=>{setQuery(meal.name.trim().slice(0,100));requestAnimationFrame(()=>document.querySelector<HTMLInputElement>(".pk-dish-result button")?.focus({preventScroll:true}));}}>
      <MealCatalogPhoto name={meal.name} category={meal.category} tier={meal.tier}/><span>{t(meal.name)}</span>
     </button>)}
    </div>}
    {region&&<div className="pk-dish-result"><span>{t("Region")} · {region}</span><button type="button" onClick={()=>setRegion("")}>{t("Clear")} ×</button></div>}
    {query&&<div className="pk-dish-result"><span>{query}</span><button type="button" onClick={()=>setQuery("")}>{t("Clear")} ×</button></div>}
    <div id="home-explore-panel" role="tabpanel" aria-labelledby={"explore-tab-"+activeTab} tabIndex={0}>
     {activeTab==="nearby"?(available&&recommendedRows.length>0?<CustomerDiscoveryShelf rows={recommendedRows} kitchens={kitchens} hasPin={hasPin} offer={offer} showOfferDetails={false}/>:<p role="status">{t(available?"No nearby menus match these filters.":"Kitchen availability is temporarily unavailable")}</p>):<><MenuResultsTools title={t(sectionLabel)} regions={regions} region={region} onRegion={setRegion} diet={diet} onDiet={setDiet} view={mealView} onView={setMealView}/>{exploreRows.length?<div id="home-explore-rail" className="paustik-menu-card-grid pk-meal-layout" data-view={mealView}>{exploreRows.map(mealCard)}</div>:<>{emptyMeals}{activeTab==="subscription"&&dailyRows.length>0&&<button type="button" className="button button-quiet" onClick={()=>chooseTab("once")}>{t("Order for today")} →</button>}</>}</>}
    </div>
    {available&&soldOutKitchens.length>0&&<details className="pk-soldout-menu" open={activeTab==="nearby"?!recommendedRows.length:!exploreRows.length}><summary>{t("Sold out")} · {soldOutKitchens.reduce((n,k)=>n+k.meals.length,0)}</summary>{soldOutKitchens.map(k=><div key={k.id}><strong>{k.name}</strong>{k.meals.map(m=><Link key={m.menuId??m.id} href={"/customer/kitchens/"+encodeURIComponent(k.id)+"?"+new URLSearchParams({mode:m.oneTimeOnly?"once":"subscription",day:m.serviceDate,...(m.menuId?{meal:m.menuId}:{}),...(!m.oneTimeOnly?{draftPeriod:m.mealPeriod??"LUNCH"}:{})}).toString()}><span>{t(m.name)} · {m.serviceDate}</span><b>{t("Sold out")}</b></Link>)}</div>)}</details>}
  </section>}
  {pantryVisible&&(mode==="pantry"||activeTab!=="nearby")&&<HomePantry query={query} diet={diet} maxPrice={maxPrice} sort={sort}/>}
  {shortcuts&&<div className="pk-lower-shortcuts">{shortcuts}</div>}
  <section className="menu-first-location" aria-labelledby="menu-first-location-title">
   <div><h2 id="menu-first-location-title">{t("Kitchens near you")}</h2><p className={nearby.length?"menu-location-ok":"menu-location-warn"} role="status">{t(status,{count:nearby.length})}</p>{deliveryArea&&<small>{deliveryArea}</small>}</div>
   <Link className="menu-location-link" href="/account/settings#delivery-address">{t(hasPin?"Change":(nearby.length||areaOperational===true)?"Confirm map pin":"Set address")} →</Link>
   {available&&!hasPin&&nearby.length>0&&<p className="menu-location-description">{t("Confirm your map pin before placing an order.")}</p>}
   {available&&!nearby.length&&<p className="menu-location-description">{t("You can still explore menus and prices.")}</p>}
  </section>
 </div>;
}
