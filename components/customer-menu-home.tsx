"use client";
import Link from "next/link";
import {useState,type ReactNode} from "react";
import {CustomerMealCard} from "./customer-meal-card";
import {CatalogDetail} from "./catalog-detail";
import {CatalogMealFacts} from "./catalog-meal";
import {MealLayout} from "./meal-layout";
import {useCustomerCart} from "./customer-cart-provider";
import {UiText,useUiLanguage} from "./ui-language";
import {filterCustomerKitchens} from "@/lib/customer-discovery-filters";
import {canBrowseOrder,homeMealRows} from "@/lib/customer-menu-home";
import type {CustomerKitchen} from "@/lib/customer-kitchen-types";
import {HomePantry} from "./food-marketplace";

export function CustomerMenuHome({kitchens,hasPin,available,areaOperational,deliveryArea,initialMode,initialQuery,initialDiet,children}:{kitchens:CustomerKitchen[];hasPin:boolean;available:boolean;areaOperational?:boolean|null;deliveryArea:string;initialMode:string;initialQuery:string;initialDiet:string;children?:ReactNode}){
 const {t,locale}=useUiLanguage(),cart=useCustomerCart();
 const [mode,setMode]=useState(initialMode),[query,setQuery]=useState(initialQuery),[diet,setDiet]=useState(initialDiet),[period,setPeriod]=useState("ALL"),[sort,setSort]=useState("nearest"),[maxPrice,setMaxPrice]=useState(0),[localOnly,setLocalOnly]=useState(false),[limit,setLimit]=useState(12);
 const nearby=kitchens.filter(k=>canBrowseOrder(k,hasPin));
 const matches=filterCustomerKitchens(localOnly?nearby:kitchens,{query,diet,period,cuisine:"",savedOnly:false,maxPrice:maxPrice||Infinity,sort,mode,showPartialPlans:true});
 const rows=homeMealRows(matches,hasPin,sort);
 const pantryVisible=(mode==="all"||mode==="pantry")&&period==="ALL"&&!localOnly;
 const clear=()=>{setMode("all");setQuery("");setDiet("all");setPeriod("ALL");setSort("nearest");setMaxPrice(0);setLocalOnly(false);setLimit(12);};
 const status=!available?"Delivery availability unavailable":!hasPin?"Check postcode & location":nearby.length?(nearby.length===1?"1 kitchen available":"{count} kitchens available"):areaOperational===false?"Outside delivery range":"No nearby meal menus available right now";
 const chip=(value:string,label:string,current:string,change:(v:string)=>void)=><button type="button" key={value} aria-pressed={current===value} onClick={()=>{change(value);setLimit(12);}}>{t(label)}</button>;
 return <div className="menu-first-home" id="customer-discover">
  <section className="menu-first-location" aria-labelledby="menu-first-location-title">
   <div><h2 id="menu-first-location-title">{t("Kitchens near you")}</h2><p className={nearby.length?"menu-location-ok":"menu-location-warn"} role="status">{t(status,{count:nearby.length})}</p>{deliveryArea&&<small>{deliveryArea}</small>}</div>
   <Link className="menu-location-link" href="/account/settings#delivery-address">{t(hasPin?"Change":"Set address")} →</Link>
   {available&&!nearby.length&&<p className="menu-location-description">{t("You can still explore menus and prices.")}</p>}
  </section>
  <section className="menu-first-controls" aria-label={t("Filters")}>
   <label className="menu-first-search"><span className="visually-hidden">{t("Search kitchens or meals")}</span><input type="search" value={query} placeholder={t("Search kitchens or meals")} maxLength={100} onChange={e=>{setQuery(e.target.value);setLimit(12);}}/></label>
   <div className="menu-chip-rail" role="group" aria-label={t("Order type")}>
    {["all","once","subscription","pantry"].map((v,i)=>chip(v,["All","Daily meals","Weekly meal plans","Paustik Pantry"][i],mode,v=>{setMode(v);if(v==="pantry"){setPeriod("ALL");setLocalOnly(false);}}))}
   </div>
   <div className="menu-chip-rail" role="group" aria-label={t("Meal preference")}>
    {["all","vegetarian","non-vegetarian"].map((v,i)=>chip(v,["All meals","Vegetarian","Non-vegetarian"][i],diet,setDiet))}
    {mode!=="pantry"&&<button type="button" aria-pressed={localOnly} onClick={()=>{setLocalOnly(v=>!v);setLimit(12);}}>{t("Delivery available")}</button>}
   </div>
   {mode!=="pantry"&&<div className="menu-chip-rail" role="group" aria-label={t("Meal period")}>{["ALL","BREAKFAST","LUNCH","DINNER"].map((v,i)=>chip(v,["All periods","Breakfast","Lunch","Dinner"][i],period,setPeriod))}</div>}
   <details className="menu-first-more"><summary>{t("Filters")}</summary><div>
    <label>{t("Price per serving")}<select value={maxPrice} onChange={e=>{setMaxPrice(Number(e.target.value));setLimit(12);}}><option value={0}>{t("Any price")}</option><option value={79}>{t("Up to ₹79")}</option><option value={99}>{t("Up to ₹99")}</option></select></label>
    {mode!=="pantry"&&<label>{t("Sort kitchens")}<select value={sort} onChange={e=>{setSort(e.target.value);setLimit(12);}}><option value="nearest">{t("Nearest first")}</option><option value="rating">{t("Highest rated")}</option><option value="price">{t("Lowest meal price")}</option></select></label>}
    <button type="button" onClick={clear}>{t("Clear filters")}</button>
   </div></details>
  </section>
  {children}
  {mode!=="pantry"&&<section className="kitchen-discovery menu-first-results" aria-labelledby="menu-first-results-title">
   <div className="menu-first-heading"><h2 id="menu-first-results-title">{t(mode==="subscription"?"Weekly meal plans":mode==="once"?"Daily meals":"Explore meals")}</h2><MealLayout/></div>
   {rows.length===0?<p role="status">{t(!available?"Kitchen availability is temporarily unavailable":kitchens.length?"No meals match these filters":"No published meals yet")} <button type="button" className="plain-button" onClick={clear}>{t("Clear filters")}</button></p>:
    <div className="paustik-menu-card-grid">{rows.slice(0,limit).map(({kitchen,meal})=>{
     const orderable=canBrowseOrder(kitchen,hasPin),daily=Boolean(meal.oneTimeOnly);
     const line=cart?.lines.find(l=>l.kind==="meal"&&l.id===meal.menuId);
     const href="/customer/kitchens/"+encodeURIComponent(kitchen.id)+"?"+new URLSearchParams(daily?{mode:"once",day:meal.serviceDate}:{mode:"subscription"}).toString()+(daily?"#kitchen-menu":"#kitchen-subscription");
     const action=()=>!orderable?<Link className="menu-browse-link" href={href}>{t("View menu →")}</Link>:!daily?<Link className="button paustik-order-action" href={href}>{t("Choose plan")}</Link>:line?<Link className="button paustik-order-action paustik-in-cart-action" href="/customer/cart">{t("✓ In cart")}</Link>:<button type="button" className="button paustik-order-action" disabled={!cart?.ready||cart.lines.length>=50} onClick={()=>cart?.add({kind:"meal",id:meal.menuId!,name:meal.name,kitchen:kitchen.name,kitchenId:kitchen.id,tier:meal.tier,mealPeriod:meal.mealPeriod,serviceDate:meal.serviceDate,deliveryTime:meal.deliveryTime,price:meal.price,quantity:1,min:1,max:Math.min(8,meal.servings)})}>{t("Add to cart")}</button>;
     return <CustomerMealCard key={kitchen.id+":"+meal.menuId+":"+daily} meal={meal} locale={locale} unavailable={!orderable} inCart={Boolean(line)}>
      <span className="menu-first-kitchen">{kitchen.name} · {kitchen.locality||kitchen.city}</span>
      <span className="menu-first-kind">{t(daily?"Daily meals":"Weekly meal plans")}</span>
      {action()}
      <CatalogDetail title={t(meal.name)}>{()=><><CatalogMealFacts meal={meal} locale={locale} sample={false}/>{action()}</>}</CatalogDetail>
     </CustomerMealCard>;
    })}</div>}
   {rows.length>limit&&<button type="button" className="button button-quiet menu-first-more-results" onClick={()=>setLimit(n=>n+12)}>{t("View more")}</button>}
  </section>}
  {pantryVisible&&<HomePantry query={query} diet={diet} maxPrice={maxPrice} sort={sort}/>}
 </div>;
}
