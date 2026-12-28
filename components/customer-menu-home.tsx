"use client";
import Link from "next/link";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {CustomerMealCard} from "./customer-meal-card";
import {CatalogDetail} from "./catalog-detail";
import {CatalogMealFacts} from "./catalog-meal";
import {HomeCarousel} from "./home-carousel";
import {indiaDate} from "@/lib/service-windows";
import {useCustomerCart} from "./customer-cart-provider";
import {useUiLanguage} from "./ui-language";
import {filterCustomerKitchens} from "@/lib/customer-discovery-filters";
import {canBrowseOrder,homeMealRows} from "@/lib/customer-menu-home";
import type {CustomerKitchen} from "@/lib/customer-kitchen-types";
import {subscriptionDayCount,MIN_SUBSCRIPTION_DAYS} from "@/lib/subscription-availability";
import {HomePantry} from "./food-marketplace";

export function CustomerMenuHome({kitchens,hasPin,available,areaOperational,deliveryArea,initialMode,initialQuery,initialDiet,today=indiaDate(),shortcuts,children}:{kitchens:CustomerKitchen[];hasPin:boolean;available:boolean;areaOperational?:boolean|null;deliveryArea:string;initialMode:string;initialQuery:string;initialDiet:string;today?:string;shortcuts?:ReactNode;children?:ReactNode}){
 const {t,locale}=useUiLanguage(),cart=useCustomerCart();
 const [mode,setMode]=useState(initialMode),[query,setQuery]=useState(initialQuery),[diet,setDiet]=useState(initialDiet),[period,setPeriod]=useState("ALL"),[sort,setSort]=useState("nearest"),[maxPrice,setMaxPrice]=useState(0),[delivery,setDelivery]=useState("all");
 const moreFilters=useRef<HTMLDetailsElement>(null),[moreOpen,setMoreOpen]=useState(false);
 useEffect(()=>{
  function openMore(){if(window.location.hash==="#menu-more-filters"&&moreFilters.current){moreFilters.current.open=true;moreFilters.current.scrollIntoView({block:"nearest"});}}
  openMore();window.addEventListener("hashchange",openMore);return()=>window.removeEventListener("hashchange",openMore);
 },[]);
 const nearby=kitchens.filter(k=>canBrowseOrder(k,hasPin));
 const matches=filterCustomerKitchens(delivery==="available"?nearby:delivery==="unavailable"?kitchens.filter(k=>!canBrowseOrder(k,hasPin)):kitchens,{query,diet,period,cuisine:"",savedOnly:false,maxPrice:maxPrice||Infinity,sort,mode,showPartialPlans:true});
 const availablePlanDays=(kitchenId:string,mealPeriod?:string)=>subscriptionDayCount(kitchens.find(k=>k.id===kitchenId)?.meals??[],mealPeriod??"LUNCH");
 const rows=homeMealRows(matches,hasPin,sort).filter(({kitchen,meal})=>mode!=="subscription"||availablePlanDays(kitchen.id,meal.mealPeriod)>=MIN_SUBSCRIPTION_DAYS);
 const pantryVisible=(mode==="all"||mode==="pantry")&&period==="ALL"&&delivery==="all";
 const chooseImageMenu=(value:string)=>{const next=mode===value?"all":value;setMode(next);if(next==="pantry"){setPeriod("ALL");setDelivery("all");}requestAnimationFrame(()=>document.getElementById(next==="pantry"?"home-pantry-title":"customer-meal-results")?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"}));};
 const clear=()=>{setMode("all");setQuery("");setDiet("all");setPeriod("ALL");setSort("nearest");setMaxPrice(0);setDelivery("all");};
 const status=!available?"Delivery availability unavailable":!hasPin&&nearby.length?"Kitchens near your postcode":!hasPin&&areaOperational===true?"No nearby meal menus available right now":!hasPin&&areaOperational===false?"Outside delivery range":!hasPin?"Check postcode & location":nearby.length?(nearby.length===1?"1 kitchen available":"{count} kitchens available"):areaOperational===false?"Outside delivery range":"No nearby meal menus available right now";
 const chip=(value:string,label:string,current:string,change:(v:string)=>void,group="order")=><button data-filter-group={group} data-filter-value={value} type="button" key={value} aria-pressed={current===value} onClick={()=>{change(value);}}>{t(label)}</button>;
 const planReady=(kitchen:CustomerKitchen,meal:CustomerKitchen["meals"][number])=>!meal.oneTimeOnly&&availablePlanDays(kitchen.id,meal.mealPeriod)>=MIN_SUBSCRIPTION_DAYS;
 const weeklyRows=rows.filter(({kitchen,meal})=>planReady(kitchen,meal));
 const todayRows=homeMealRows(matches.map(k=>({...k,meals:k.meals.filter(m=>m.oneTimeOnly&&m.serviceDate===today)})),hasPin,sort);
 const otherRows=rows.filter(({kitchen,meal})=>!planReady(kitchen,meal)&&!(meal.oneTimeOnly&&meal.serviceDate===today));
 // Avoid repeating the same daily cards when today's meals are the only available discovery.
 const showTodayInExplore=otherRows.length===0&&todayRows.length>0;
 const showWeeklyInExplore=mode==="all"&&!otherRows.length&&!todayRows.length&&weeklyRows.length>0;
 const exploreRows=mode==="subscription"||showWeeklyInExplore?weeklyRows:showTodayInExplore?todayRows:otherRows;
 const emptyMeals=<p role="status">{t(!available?"Kitchen availability is temporarily unavailable":kitchens.length?"No meals match these filters":"No published meals yet")} <button type="button" className="plain-button" onClick={clear}>{t("Clear filters")}</button></p>;
 const mealCard=({kitchen,meal}:(typeof rows)[number])=>{
     const orderable=canBrowseOrder(kitchen,hasPin),daily=Boolean(meal.oneTimeOnly),planDays=availablePlanDays(kitchen.id,meal.mealPeriod),planReady=planDays>=MIN_SUBSCRIPTION_DAYS;
     const line=cart?.lines.find(l=>l.kind==="meal"&&l.id===meal.menuId);
     const href="/customer/kitchens/"+encodeURIComponent(kitchen.id)+"?"+new URLSearchParams(daily?{mode:"once",day:meal.serviceDate}:{mode:"subscription"}).toString()+(daily?"#kitchen-menu":"#kitchen-subscription");
     const action=()=>!orderable||(!daily&&!planReady)?<Link className="menu-browse-link" href={href}>{t("View menu →")}</Link>:!daily?<Link className="button paustik-order-action" href={href}>{t("Choose plan")}</Link>:line?<Link className="button paustik-order-action paustik-in-cart-action" href="/customer/cart">{t("✓ In cart")}</Link>:<button type="button" className="button paustik-order-action" disabled={!cart?.ready||cart.lines.length>=50} onClick={()=>cart?.add({kind:"meal",id:meal.menuId!,name:meal.name,kitchen:kitchen.name,kitchenId:kitchen.id,tier:meal.tier,mealPeriod:meal.mealPeriod,serviceDate:meal.serviceDate,deliveryTime:meal.deliveryTime,price:meal.price,deliveryEstimate:meal.deliveryEstimate,deliveryContribution:meal.deliveryContribution,quantity:1,min:1,max:Math.min(5,meal.servings)})}>{t("Add to cart")}</button>;
     return <CustomerMealCard key={kitchen.id+":"+meal.menuId+":"+daily} meal={meal} locale={locale} unavailable={!orderable} inCart={Boolean(line)}>
      <span className="menu-first-kitchen">{kitchen.name} · {kitchen.locality||kitchen.city}</span>
      <span className="menu-first-kind">{t(daily?"Daily meals":planReady?"Weekly meal plans":"Menu")}{!daily&&planReady&&<> · {[3,5,7].filter(n=>n<=planDays).join(" / ")} {t("days")}</>}</span>
      {action()}
      <CatalogDetail title={t(meal.name)}>{()=><><CatalogMealFacts meal={meal} locale={locale} sample={false}/>{action()}</>}</CatalogDetail>
     </CustomerMealCard>;
 };
 return <div className="menu-first-home" id="customer-discover">
  {children}
  <section id="customer-discover-filters" className="menu-first-controls" aria-label={t("Filters")}>
   <div className="menu-chip-rail" tabIndex={0} role="group" aria-label={t("Order type")}>
    {["all","once","subscription","pantry"].map((v,i)=>chip(v,["All","Daily meals","Weekly plans","Paustik Pantry"][i],mode,v=>{setMode(v);if(v==="pantry"){setPeriod("ALL");setDelivery("all");}}))}
    {mode!=="pantry"&&<><span className="menu-chip-divider" aria-hidden="true"/>{["ALL","BREAKFAST","LUNCH","DINNER"].map((v,i)=>chip(v,["All meals","Breakfast","Lunch","Dinner"][i],period,setPeriod,"period"))}</>}
   </div>
   <div className="menu-chip-rail" tabIndex={0} role="group" aria-label={t("Meal preference")}>
    <button type="button" className="menu-more-chip" aria-controls="menu-more-filters" aria-expanded={moreOpen} onClick={()=>{if(moreFilters.current){moreFilters.current.open=!moreFilters.current.open;if(moreFilters.current.open)moreFilters.current.scrollIntoView({block:"nearest"});}}}>{t("More filters")} +</button>
    {["all","vegetarian","non-vegetarian"].map((v,i)=>chip(v,["Any diet","Vegetarian","Non-vegetarian"][i],diet,setDiet,"diet"))}
    {mode!=="pantry"&&<><span className="menu-chip-divider" aria-hidden="true"/>{["all","available","unavailable"].map((v,i)=>chip(v,["Any delivery","Delivery available","Delivery unavailable"][i],delivery,setDelivery,"delivery"))}</>}
   </div>
   {query&&<div className="menu-search-context"><span>{t("Search")}: {query}</span><button type="button" onClick={()=>{setQuery("");}}>{t("Clear")}</button></div>}
   <details className="menu-first-more" id="menu-more-filters" ref={moreFilters} onToggle={e=>setMoreOpen(e.currentTarget.open)}><summary className="visually-hidden">{t("More filters")}</summary><div>
    <label>{t("Price per serving")}<select value={maxPrice} onChange={e=>{setMaxPrice(Number(e.target.value));}}><option value={0}>{t("Any price")}</option><option value={79}>{t("Up to ₹79")}</option><option value={99}>{t("Up to ₹99")}</option></select></label>
    {mode!=="pantry"&&<label>{t("Sort kitchens")}<select value={sort} onChange={e=>{setSort(e.target.value);}}><option value="nearest">{t("Nearest first")}</option><option value="rating">{t("Highest rated")}</option><option value="price">{t("Lowest meal price")}</option></select></label>}
    <button type="button" onClick={clear}>{t("Clear filters")}</button><button type="button" onClick={()=>{if(moreFilters.current)moreFilters.current.open=false;}}>{t("Close")}</button>
   </div></details>
  </section>
  {mode!=="pantry"&&<>
   <section id="customer-meal-results" className="kitchen-discovery menu-first-results" aria-labelledby="home-explore-rail-title">
    {!hasPin&&nearby.length>0&&<p className="menu-location-description"><span>{t("Meals near your postcode. Confirm your map pin at checkout.")}</span></p>}
    <HomeCarousel id="home-explore-rail" title={mode==="subscription"?"Weekly meal plans":"Explore meals"} count={exploreRows.length} meal empty={emptyMeals}>{exploreRows.map(mealCard)}</HomeCarousel>
   </section>
  </>}
  <nav className="pk-image-menu" aria-label={t("Order type")}>
   {([["once","Daily meals","home-one-day-v2.webp"],["subscription","Weekly plans","home-meal-plans-v2.webp"],["pantry","Paustik Pantry","home-homemade-v2.webp"]] as const).map(([value,label,image])=><button type="button" key={value} aria-pressed={mode===value} onClick={()=>chooseImageMenu(value)}><span aria-hidden="true" style={{backgroundImage:"url(/assets/"+image+")"}}/><strong>{t(label)}</strong></button>)}
  </nav>
  {mode!=="pantry"&&<>
   {mode!=="subscription"&&<section id="today-meals" className="kitchen-discovery menu-first-results pk-today-shelf" aria-labelledby="home-today-rail-title">
    <HomeCarousel id="home-today-rail" title="Order a meal for today" headingClass="pk-shelf-banner pk-today-banner" count={showTodayInExplore?0:todayRows.length} meal empty={showTodayInExplore?<Link className="pk-today-link" href="#customer-meal-results">{t("Order a meal")} →</Link>:<p role="status">{t("No meals available today")}</p>}>{!showTodayInExplore&&todayRows.map(mealCard)}</HomeCarousel>
   </section>}
   {mode==="all"&&<section id="weekly-meals" className="kitchen-discovery menu-first-results pk-weekly-shelf" aria-labelledby="home-weekly-rail-title">
    <HomeCarousel id="home-weekly-rail" title="Weekly meal plans" headingClass="pk-shelf-banner pk-weekly-banner" subtitle="3, 5 or 7 days" count={showWeeklyInExplore?0:weeklyRows.length} meal empty={showWeeklyInExplore?<Link className="pk-today-link" href="#customer-meal-results">{t("Choose plan")} →</Link>:<p role="status">{t("No weekly plans match these filters")}</p>}>{!showWeeklyInExplore&&weeklyRows.map(mealCard)}</HomeCarousel>
   </section>}
  </>}
  {pantryVisible&&<HomePantry query={query} diet={diet} maxPrice={maxPrice} sort={sort}/>}
  {shortcuts&&<div className="pk-lower-shortcuts">{shortcuts}</div>}
  <section className="menu-first-location" aria-labelledby="menu-first-location-title">
   <div><h2 id="menu-first-location-title">{t("Kitchens near you")}</h2><p className={nearby.length?"menu-location-ok":"menu-location-warn"} role="status">{t(status,{count:nearby.length})}</p>{deliveryArea&&<small>{deliveryArea}</small>}</div>
   <Link className="menu-location-link" href="/account/settings#delivery-address">{t(hasPin?"Change":(nearby.length||areaOperational===true)?"Confirm map pin":"Set address")} →</Link>
   {available&&!hasPin&&nearby.length>0&&<p className="menu-location-description">{t("Confirm your map pin before placing an order.")}</p>}
   {available&&!nearby.length&&<p className="menu-location-description">{t("You can still explore menus and prices.")}</p>}
  </section>
  <div id="customer-video-control" className="pk-background-preference"/>
 </div>;
}
