"use client";

import {useOfferWords} from "./coupon-shelf";
import {useCustomerCart} from "@/components/customer-cart-provider";
import {CustomerMealCard} from "@/components/customer-meal-card";
import {KitchenCardCover,KitchenCuisineTags} from "@/components/kitchen-card-cover";
import { KitchenAvatar } from "@/components/kitchen-avatar";
import Link from "next/link";
import { useState } from "react";
import { FavoriteKitchenButton } from "@/components/customer-marketplace-controls";
import { kitchenMoney, type CustomerKitchen } from "@/lib/customer-kitchen-types";
import { PostcodeCheck } from "./postcode-check";
import {filterCustomerKitchens} from "@/lib/customer-discovery-filters";
import {UiText,useUiLanguage} from "@/components/ui-language";

type Diet = "all" | "vegetarian" | "non-vegetarian";

function KitchenCard({ kitchen, sample, onSelect,mode="all" }: { kitchen: CustomerKitchen; sample: boolean; onSelect?: (kitchen: CustomerKitchen) => void;mode?:string }) {
  const {t}=useUiLanguage();
  const price = kitchen.meals.length ? Math.min(...kitchen.meals.map(meal => meal.price)) : null;
  const hasVeg = kitchen.meals.some(meal => meal.category !== "NON_VEGETARIAN");
  const hasNonVeg = kitchen.meals.some(meal => meal.category === "NON_VEGETARIAN");
  const deliveryLabel = sample ? "Sample · no booking" : kitchen.canDeliver === false ? "Browse only" : null;
  const content = <>
    <KitchenCardCover name={kitchen.name} image={kitchen.profileImage} kind={kitchen.imageKind} tier={kitchen.meals[0]?.tier} sample={sample}/>
    <div className="kitchen-compact-copy">
      <div className="kitchen-card-identity">
        <KitchenAvatar name={kitchen.motherName} image={kitchen.profileImage} kind={kitchen.imageKind}/>
        <div>
          <h3>{kitchen.name}</h3>
          <p><UiText text="By"/> {kitchen.motherName}{kitchen.locality && " · "+kitchen.locality}</p>
        </div>
        <span className="kitchen-result-rating">{kitchen.rating > 0 ? "★ "+kitchen.rating.toFixed(1) : t("New")}</span>
      </div>
      <KitchenCuisineTags cuisine={kitchen.cuisine} hasVeg={hasVeg} hasNonVeg={hasNonVeg}/>
      {deliveryLabel && <small className="kitchen-sample-label"><UiText text={deliveryLabel}/></small>}
      <div className="kitchen-result-bottom">
        <span>{price !== null ? <><UiText text="From"/> <strong>{kitchenMoney(price)}</strong></> : <UiText text="Menu coming soon"/>}
          {kitchen.distanceKm !== undefined && <small> · {"~"+kitchen.distanceKm} <UiText text="km"/></small>}
        </span>
        <b><UiText text="View menu →"/></b>
      </div>
    </div>
  </>;
  return <article className="kitchen-result-card kitchen-compact-card kitchen-profile-card-v2">{onSelect ? <button type="button" className="kitchen-result-main" onClick={() => onSelect(kitchen)} aria-label={t("View {kitchen}, menu and subscriptions",{kitchen:kitchen.name})}>{content}</button> : <Link className="kitchen-result-main" href={"/customer/kitchens/" + encodeURIComponent(kitchen.id)+(mode==="subscription"?"?mode=subscription#kitchen-subscription":mode==="once"?"?mode=once#kitchen-menu":"")} aria-label={t("View {kitchen}, menu and subscriptions",{kitchen:kitchen.name})}>{content}</Link>}{!sample && <div className="kitchen-result-save"><FavoriteKitchenButton kitchenId={kitchen.id} initiallySaved={Boolean(kitchen.isFavorite)}/></div>}</article>;
}

export function KitchenDiscovery({ kitchens, sampleKitchens, hasDeliveryPin, deliveryArea, areaOperational, available, previewOnly = false, onPreviewSelect,initialMode="all",initialQuery="",initialDiet="all" }: {
  kitchens: CustomerKitchen[];
  sampleKitchens: CustomerKitchen[];
  hasDeliveryPin: boolean;
  deliveryArea: string;
  areaOperational?: boolean | null;
  available: boolean;
  previewOnly?: boolean;
  onPreviewSelect?: (kitchen: CustomerKitchen) => void;
  initialMode?:string; initialQuery?:string; initialDiet?:Diet;
}) {
  const {t,locale}=useUiLanguage();
  const cart=useCustomerCart();
  const [view, setView] = useState<"list" | "grid">("grid");
  const [search, setSearch] = useState(initialQuery);
  const [diet, setDiet] = useState<Diet>(initialDiet);
  const [savedOnly, setSavedOnly] = useState(false);
  const [newOnly,setNewOnly]=useState(false);
  const hasNearbyNew=kitchens.some(k=>k.canDeliver===true&&Boolean(k.joinedAt));
  const [servings, setServings] = useState(0);
  const [period,setPeriod]=useState("ALL"),[cuisine,setCuisine]=useState(""),[maxPrice,setMaxPrice]=useState(0),[sort,setSort]=useState("nearest"),[mode,setMode]=useState(initialMode);
  const words=useOfferWords(),browseOnly=!previewOnly&&kitchens.length>0&&(!hasDeliveryPin||kitchens.every(k=>k.canDeliver===false));
  const coverageUnavailable = areaOperational === false;
  const results=filterCustomerKitchens(newOnly?kitchens.filter(k=>k.canDeliver===true&&k.joinedAt):kitchens,{query:search,diet,savedOnly,period,cuisine,maxPrice:maxPrice||Infinity,servings,sort,mode});
  const showMeals=mode==="once"&&!previewOnly;
  const mealRows = results.filter(kitchen => hasDeliveryPin && kitchen.canDeliver === true).flatMap(kitchen => {
    const unique = new Map<string, CustomerKitchen["meals"][number]>();
    for (const meal of [...kitchen.meals].sort((a,b)=>a.serviceDate.localeCompare(b.serviceDate))) {
      const key = meal.id + ":" + (meal.mealPeriod ?? "LUNCH");
      if (!unique.has(key)) unique.set(key,meal);
    }
    return [...unique.values()].map(meal => ({kitchen,meal}));
  });
  const activeFilters = Boolean(search.trim() || diet !== "all" || savedOnly||newOnly||period!=="ALL"||cuisine||maxPrice||servings);
  function clearFilters(){setSearch("");setDiet("all");setSavedOnly(false);setNewOnly(false);setPeriod("ALL");setCuisine("");setMaxPrice(0);setServings(0);setSort("nearest");}

  return <section className="kitchen-discovery discovery-compact" id="customer-discover" aria-labelledby="nearby-kitchens-title">
    <div className="kitchen-section-heading"><div><h2 id="nearby-kitchens-title">{showMeals?t("One-time meals"):browseOnly?words("Browse kitchens","रसोई देखें","ରୋଷେଇଘର ଦେଖନ୍ତୁ"):t(hasDeliveryPin?"Kitchens near you":"Explore mother-led kitchens")}</h2>{previewOnly&&deliveryArea&&<small>{deliveryArea}</small>}</div><Link className="text-link" href="/help#customer-workspace">{t("Help")} ↗</Link></div>
    {!previewOnly && available && (!hasDeliveryPin || browseOnly) && <aside className="pk-area"><strong><UiText text={!hasDeliveryPin ? "Check if Paustik operates in your area" : coverageUnavailable ? "Delivery is not operational at this location yet" : "No nearby meal menus available right now"}/></strong><p><UiText text={!hasDeliveryPin ? "Choose your postal PIN and map location in Settings to check nearby kitchens." : "You can still explore menus and prices."}/></p><Link className="button button-small button-quiet" href="/account/settings#delivery-address"><UiText text={!hasDeliveryPin ? "Check postcode & location" : "Update delivery location"}/> →</Link>
      {(!hasDeliveryPin || coverageUnavailable) && <PostcodeCheck settingsHref="/account/settings#delivery-address"/>}</aside>}
    {kitchens.length>0&&<div className="kitchen-filters compact-discovery-filters">
     <label className="kitchen-search"><span className="visually-hidden">{t("Search kitchens or meals")}</span><input type="search" placeholder={t("Search kitchens or meals")} value={search} onChange={e=>setSearch(e.target.value)}/></label>
     <div className="kitchen-diet-tabs" role="group" aria-label={t("Meal preference")}>
       <button type="button" aria-pressed={diet==="all"} onClick={()=>setDiet("all")}>{t("All")}</button>
       <button type="button" aria-pressed={diet==="vegetarian"} onClick={()=>setDiet("vegetarian")}>{t("Vegetarian")}</button>
       <button type="button" aria-pressed={diet==="non-vegetarian"} onClick={()=>setDiet("non-vegetarian")}>{t("Non-vegetarian")}</button>
     </div>
     <div className="meal-period-shortcuts" role="group" aria-label={t("Meal period")}>
       {[["ALL","All periods"],["BREAKFAST","Breakfast"],["LUNCH","Lunch"],["DINNER","Light dinner"]].map(([value,label])=><button key={value} type="button" aria-pressed={period===value} onClick={()=>setPeriod(value)}>{t(label)}</button>)}
       {hasNearbyNew&&<button type="button" aria-pressed={newOnly} onClick={()=>setNewOnly(v=>!v)}>{t("New kitchens nearby")}</button>}
     </div>
     <details className="discovery-more-filters"><summary>{t("Filters")}{activeFilters&&<span aria-hidden="true"> ·</span>}</summary><div>
      <label>{t("Order type")}<select value={mode} onChange={e=>setMode(e.target.value)}><option value="all">{t("All meals")}</option><option value="subscription">{t("Meal subscriptions")}</option><option value="once">{t("One-time meals")}</option></select></label>
      <label>{t("Meal period")}<select value={period} onChange={e=>setPeriod(e.target.value)}><option value="ALL">{t("All periods")}</option><option value="BREAKFAST">{t("Good morning · Breakfast")}</option><option value="LUNCH">{t("Good afternoon · Lunch")}</option><option value="DINNER">{t("Good evening · Dinner")}</option></select></label>
      <label>{t("Cuisine")}<select value={cuisine} onChange={e=>setCuisine(e.target.value)}><option value="">{t("All cuisines")}</option>{[...new Set(kitchens.map(k=>k.cuisine))].sort().map(c=><option key={c}>{c}</option>)}</select></label>
      <label>{t("Servings needed")}<select value={servings} onChange={e=>setServings(Number(e.target.value))}>
        <option value={0}>{t("Any number of servings")}</option>
        {Array.from({length:8},(_,index)=>index+1).map(count=><option value={count} key={count}>{count}</option>)}
      </select></label>
      <label>{t("Price per serving")}<select value={maxPrice} onChange={e=>setMaxPrice(Number(e.target.value))}><option value={0}>{t("Any price")}</option><option value={79}>{t("Up to ₹79")}</option><option value={99}>{t("Up to ₹99")}</option></select></label>
      <label>{t("Sort kitchens")}<select value={sort} onChange={e=>setSort(e.target.value)}><option value="nearest">{t("Nearest first")}</option><option value="rating">{t("Highest rated")}</option><option value="price">{t("Lowest meal price")}</option></select></label>
      <button type="button" className="plain-button" aria-pressed={savedOnly} onClick={()=>setSavedOnly(v=>!v)}>{t("Saved kitchens")}</button><button type="button" className="plain-button" onClick={clearFilters}>{t("Clear filters")}</button>
      <div className="kitchen-view-switch" role="group" aria-label={t("Kitchen view")}><button type="button" aria-pressed={view==="list"} onClick={()=>setView("list")}>{t("List")}</button><button type="button" aria-pressed={view==="grid"} onClick={()=>setView("grid")}>{t("Grid")}</button></div>
     </div></details>
    </div>}
    {showMeals && !mealRows.length ? <div className="discovery-empty-inline" role="status">
      <p>{t(!available ? "Kitchen availability is temporarily unavailable" : !hasDeliveryPin ? "Check if Paustik operates in your area" : coverageUnavailable ? "Delivery is not operational at this location yet" : "No single meals available for this address right now.")}</p>
      <Link className="text-link" href="/account/settings#delivery-address">{t("Check delivery address")} →</Link>
      {activeFilters && kitchens.length > 0 && <button type="button" className="plain-button" onClick={clearFilters}>{t("Clear filters")}</button>}
    </div> : showMeals ? <><p className="kitchen-result-count" role="status">{mealRows.length} <UiText text="meals"/></p><div className="paustik-kitchen-meal-groups">{results.filter(k=>mealRows.some(row=>row.kitchen.id===k.id)).map(kitchen=><section className="paustik-kitchen-meal-group" key={kitchen.id}>
      <header className="paustik-menu-kitchen-heading"><KitchenAvatar name={kitchen.motherName} image={kitchen.profileImage} kind={kitchen.imageKind}/><div><h3>{kitchen.name} <span className="paustik-menu-approved"><UiText text="Approved kitchen"/></span></h3><p>{kitchen.motherName} · {kitchen.locality}{kitchen.rating>0&&" · ★ "+kitchen.rating.toFixed(1)}</p></div><Link className="text-link" href={"/customer/kitchens/"+encodeURIComponent(kitchen.id)+"?mode=once#kitchen-menu"}>{t("View menu →")}</Link></header>
      <div className="paustik-menu-card-grid">{mealRows.filter(row=>row.kitchen.id===kitchen.id).map(({meal})=>{
        const canBook=hasDeliveryPin&&kitchen.canDeliver!==false&&meal.servings>0&&!!meal.menuId;
        const href="/customer/kitchens/"+encodeURIComponent(kitchen.id)+"?"+new URLSearchParams(canBook?{mode:"once",meal:meal.menuId!}:{mode:"once",day:meal.serviceDate}).toString()+"#kitchen-menu";
        const added=cart?.lines.some(line=>line.kind==="meal"&&line.id===meal.menuId);
        return <CustomerMealCard key={meal.id+":"+meal.mealPeriod} meal={meal} locale={locale} inCart={added}>
          {canBook&&cart?(added?<Link className="button paustik-order-action paustik-in-cart-action" href="/customer/cart">{t("✓ In cart")}</Link>:<button type="button" className="button paustik-order-action" disabled={!cart.ready||cart.lines.length>=50} onClick={()=>cart.add({kind:"meal",id:meal.menuId!,name:meal.name,kitchen:kitchen.name,kitchenId:kitchen.id,tier:meal.tier,serviceDate:meal.serviceDate,deliveryTime:meal.deliveryTime,price:meal.price,quantity:1,min:1,max:Math.min(8,meal.servings)})}>{t("+ Add to order")}</button>):<Link className="text-link" href={href}>{t("View menu →")}</Link>}
        </CustomerMealCard>;
      })}</div>
    </section>)}</div></>:results.length>0?<><p className="kitchen-result-count" role="status">{browseOnly?words("Browse only","केवल देखें","କେବଳ ଦେଖନ୍ତୁ")+" · "+results.length:t("{count} kitchens available",{count:results.length})}</p><div className={"kitchen-result-grid kitchen-view-"+view}>{results.map(k=><KitchenCard key={k.id} kitchen={k} sample={previewOnly} onSelect={onPreviewSelect} mode={mode}/>)}</div></>:<div className="discovery-empty-inline" role="status"><p>{t(!available?"Kitchen availability is temporarily unavailable":activeFilters&&kitchens.length?"No kitchens match these filters":coverageUnavailable?"Delivery is not operational at this location yet":"No published meals in this area yet.")}</p><p>{t(!available?"Refresh this page to retry. Your existing orders are still available in Orders.":kitchens.length?"Try fewer filters or a different meal period.":"Check your delivery address, try another area or return when new menus are published.")}</p><a className="text-link" href={previewOnly?"/browse":"/account/settings#delivery-address"}>{t(previewOnly?"Browse kitchens":"Check postcode & location")} →</a>{activeFilters&&kitchens.length>0&&<button type="button" className="plain-button" onClick={clearFilters}>{t("Clear filters")}</button>}</div>}
    {sampleKitchens.length>0&&(!kitchens.length||!activeFilters||mode!=="all")&&<section className="pk-practice"><h3>{words("Practice kitchens","अभ्यास रसोई","ଅଭ୍ୟାସ ରୋଷେଇଘର")}</h3><p>{t("Sample kitchens, menus and subscription prices. No orders are created.")}</p><div className={"kitchen-result-grid kitchen-view-"+view}>{sampleKitchens.map(k=><KitchenCard key={k.id} kitchen={k} sample mode={mode}/>)}</div></section>}
  </section>;
}
