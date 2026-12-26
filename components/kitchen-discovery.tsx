"use client";

import {useOfferWords} from "./coupon-shelf";
import {useCustomerCart} from "@/components/customer-cart-provider";
import {CustomerMealCard} from "@/components/customer-meal-card";
import "./order-choice.css";
import {FoodMarketplace} from "./food-marketplace";
import {KitchenCardCover} from "@/components/kitchen-card-cover";
import { KitchenAvatar } from "@/components/kitchen-avatar";
import Link from "next/link";
import { useState,useEffect,useRef } from "react";
import { FavoriteKitchenButton } from "@/components/customer-marketplace-controls";
import { kitchenMoney, type CustomerKitchen } from "@/lib/customer-kitchen-types";
import {KitchenAreaCheck} from "./kitchen-area-check";
import {filterCustomerKitchens} from "@/lib/customer-discovery-filters";
import {KitchenCardCollection,KitchenViewSwitch,type KitchenCardView} from "./kitchen-card-collection";
import {KitchenDetailsDialog,kitchenMenuHref} from "./kitchen-details-dialog";
import {UiText,useUiLanguage} from "@/components/ui-language";

type Diet = "all" | "vegetarian" | "non-vegetarian";

function KitchenCard({ kitchen, sample, onSelect,mode="all",browseOnly=false }: { kitchen: CustomerKitchen; sample: boolean; onSelect?: (kitchen: CustomerKitchen) => void;mode?:string;browseOnly?:boolean }) {
  const {t}=useUiLanguage();
  const price = kitchen.meals.length ? Math.min(...kitchen.meals.map(meal => meal.price)) : null;
  const deliveryLabel = sample ? "Sample · no booking" : (browseOnly || kitchen.canDeliver === false) ? "Browse only" : null;
  const content = <>
    <KitchenCardCover name={kitchen.name} image={kitchen.profileImage} kind={kitchen.imageKind} tier={kitchen.meals[0]?.tier} sample={sample}/>
    <div className="kitchen-compact-copy">
      <div className="kitchen-card-identity">
        <h3>{kitchen.name}</h3>
        <p>{kitchen.distanceKm!=null?kitchen.distanceKm+" km":kitchen.locality || kitchen.city}</p>
      </div>
      <div className="kitchen-compact-meta"><span className="kitchen-result-rating">{kitchen.rating > 0 ? "★ "+kitchen.rating.toFixed(1) : t("New kitchen")}</span>
      {price !== null ? <span><UiText text="From"/> <strong>{kitchenMoney(price)}</strong></span> : <span><UiText text="Menu coming soon"/></span>}</div>
      {deliveryLabel && <small className="kitchen-sample-label"><UiText text={deliveryLabel}/></small>}
      <div className="kitchen-result-bottom">
        <b><UiText text={mode==="subscription"&&!sample?"Meal plans":onSelect?"View details":"View menu"}/> →</b>
      </div>
    </div>
  </>;
  return <article className={"kitchen-result-card kitchen-compact-card kitchen-profile-card-v2 kitchen-compact-tile"+(sample?" is-sample":"")}>{onSelect && (sample||mode!=="subscription") ? <button type="button" className="kitchen-result-main" aria-haspopup="dialog" onClick={() => onSelect(kitchen)} aria-label={t("View {kitchen}, menu and subscriptions",{kitchen:kitchen.name})}>{content}</button> : <Link className="kitchen-result-main" href={kitchenMenuHref(kitchen.id,mode)} aria-label={t("View {kitchen}, menu and subscriptions",{kitchen:kitchen.name})}>{content}</Link>}{!sample&&mode==="subscription"&&onSelect&&<div className="pk-catalog-links"><button type="button" className="plain-button" onClick={()=>onSelect(kitchen)}>{t("View details")}</button></div>}{!sample && <div className="kitchen-result-save"><FavoriteKitchenButton kitchenId={kitchen.id} initiallySaved={Boolean(kitchen.isFavorite)} compact/></div>}</article>;
}

export function KitchenDiscovery({ kitchens, sampleKitchens, hasDeliveryPin, deliveryArea, areaOperational, available, previewOnly = false, onPreviewSelect,initialMode="all",initialQuery="",initialDiet="all",homeLayout=false }: {
  kitchens: CustomerKitchen[];
  sampleKitchens: CustomerKitchen[];
  hasDeliveryPin: boolean;
  deliveryArea: string;
  areaOperational?: boolean | null;
  available: boolean;
  previewOnly?: boolean;
  onPreviewSelect?: (kitchen: CustomerKitchen) => void;
  initialMode?:string; initialQuery?:string; initialDiet?:Diet;homeLayout?:boolean;
}) {
  const {t,locale}=useUiLanguage();
  const cart=useCustomerCart();
  const [browseOpen,setBrowseOpen]=useState(!homeLayout||initialMode!=="all"||Boolean(initialQuery)||initialDiet!=="all");
  const [view, setView] = useState<KitchenCardView>("grid");
  const [selectedKitchenId,setSelectedKitchenId]=useState<string|null>(null);
  const selectedKitchen=kitchens.find(k=>k.id===selectedKitchenId);
  const [search, setSearch] = useState(initialQuery);
  const [diet, setDiet] = useState<Diet>(initialDiet);
  const [savedOnly, setSavedOnly] = useState(false);
  const [newOnly,setNewOnly]=useState(false);
  const hasNearbyNew=kitchens.some(k=>k.canDeliver===true&&Boolean(k.joinedAt));
  const [quantities,setQuantities]=useState<Record<string,number>>({});
  const [servings, setServings] = useState(0);
  const [period,setPeriod]=useState("ALL"),[cuisine,setCuisine]=useState(""),[maxPrice,setMaxPrice]=useState(0),[sort,setSort]=useState("nearest"),[mode,setMode]=useState(initialMode);
  const words=useOfferWords(),browseOnly=!previewOnly&&kitchens.length>0&&(!hasDeliveryPin||kitchens.every(k=>k.canDeliver===false));
  const coverageUnavailable = areaOperational === false;
  const filteredResults=filterCustomerKitchens(newOnly?kitchens.filter(k=>k.canDeliver===true&&k.joinedAt):kitchens,{query:search,diet,savedOnly,period,cuisine,maxPrice:maxPrice||Infinity,servings,sort,mode});
  const nearby=filteredResults.filter(k=>hasDeliveryPin&&k.canDeliver===true);
  const results=mode==="all"&&homeLayout&&!browseOpen&&nearby.length?nearby:filteredResults;
  const showMeals=mode==="once"&&!previewOnly;
  const mealRows = results.flatMap(kitchen => {
    const unique = new Map<string, CustomerKitchen["meals"][number]>();
    for (const meal of [...kitchen.meals].sort((a,b)=>a.serviceDate.localeCompare(b.serviceDate))) {
      const key = (meal.menuId??meal.id) + ":" + (meal.mealPeriod ?? "LUNCH");
      if (!unique.has(key)) unique.set(key,meal);
    }
    return [...unique.values()].map(meal => ({kitchen,meal}));
  });
  const activeFilters = Boolean(search.trim() || diet !== "all" || savedOnly||newOnly||period!=="ALL"||cuisine||maxPrice||servings);
  function clearFilters(){setSearch("");setDiet("all");setSavedOnly(false);setNewOnly(false);setPeriod("ALL");setCuisine("");setMaxPrice(0);setServings(0);setSort("nearest");}

  const searchInput=useRef<HTMLInputElement>(null),browseActivated=useRef(false);
  useEffect(()=>{if(browseOpen&&browseActivated.current){searchInput.current?.focus();browseActivated.current=false;}},[browseOpen]);
  const openBrowse=()=>{browseActivated.current=true;setBrowseOpen(true);};
  return <section className="kitchen-discovery discovery-compact" id="customer-discover" aria-labelledby="nearby-kitchens-title">
    <div className="kitchen-section-heading"><div><h2 id="nearby-kitchens-title">{showMeals?t("One-time meals"):homeLayout&&!browseOpen?t(nearby.length?"Kitchens near you":"Explore mother-led kitchens"):browseOnly?words("Browse kitchens","रसोई देखें","ରୋଷେଇଘର ଦେଖନ୍ତୁ"):t(hasDeliveryPin?"Kitchens near you":"Explore mother-led kitchens")}</h2>{previewOnly&&deliveryArea&&<small>{deliveryArea}</small>}</div><Link className="text-link" href="/help#customer-workspace">{t("Help")} ↗</Link></div>

    {kitchens.length>0&&browseOpen&&<div className="kitchen-filters compact-discovery-filters" id={homeLayout?"customer-browse-filters":undefined}>
     <label className="kitchen-search"><span className="visually-hidden">{t("Search kitchens or meals")}</span><input ref={searchInput} type="search" placeholder={t("Search kitchens or meals")} value={search} onChange={e=>setSearch(e.target.value)}/></label>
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
      {hasNearbyNew&&<button type="button" className="plain-button" aria-pressed={newOnly} onClick={()=>setNewOnly(v=>!v)}>{t("New kitchens nearby")}</button>}
      <button type="button" className="plain-button" aria-pressed={savedOnly} onClick={()=>setSavedOnly(v=>!v)}>{t("Saved kitchens")}</button><button type="button" className="plain-button" onClick={clearFilters}>{t("Clear filters")}</button>
     </div></details>
     <div className="kitchen-diet-tabs" role="group" aria-label={t("Meal preference")}>
       <button type="button" aria-pressed={diet==="all"} onClick={()=>setDiet("all")}>{t("All")}</button>
       <button type="button" aria-pressed={diet==="vegetarian"} onClick={()=>setDiet("vegetarian")}>{t("Vegetarian")}</button>
       <button type="button" aria-pressed={diet==="non-vegetarian"} onClick={()=>setDiet("non-vegetarian")}>{t("Non-vegetarian")}</button>
     </div>
    </div>}
    {showMeals&&<nav className="pk-catalog-links"><a className="button button-secondary" href="#product-catalog">{t("Paustik Food Store")}</a><Link className="button" href="/customer/cart">{t("Cart")} · {cart?.lines.reduce((n,l)=>n+l.quantity,0)??0}</Link></nav>}
    {showMeals&&mealRows.length>0&&browseOnly&&<p className="form-note"><UiText text="Add meals to your cart and confirm delivery at checkout."/> <Link className="text-link" href="/account/settings#delivery-address">{t("Check delivery address")} →</Link></p>}
    {showMeals && !mealRows.length ? <div className="discovery-empty-inline" role="status">
      <p>{t(!available ? "Kitchen availability is temporarily unavailable" : !hasDeliveryPin ? "Check if Paustik operates in your area" : coverageUnavailable ? "Delivery is not operational at this location yet" : "No single meals available for this address right now.")}</p>
      <Link className="text-link" href="/account/settings#delivery-address">{t("Check delivery address")} →</Link>
      {activeFilters && kitchens.length > 0 && <button type="button" className="plain-button" onClick={clearFilters}>{t("Clear filters")}</button>}
    </div> : showMeals ? <><p className="kitchen-result-count" role="status">{mealRows.length} <UiText text="meals"/></p><div className="paustik-kitchen-meal-groups">{results.filter(k=>mealRows.some(row=>row.kitchen.id===k.id)).map(kitchen=><section className="paustik-kitchen-meal-group" key={kitchen.id}>
      <header className="paustik-menu-kitchen-heading"><KitchenAvatar name={kitchen.motherName} image={kitchen.profileImage} kind={kitchen.imageKind}/><div><h3>{kitchen.name} <span className="paustik-menu-approved"><UiText text="Approved kitchen"/></span></h3><p>{kitchen.distanceKm!=null?kitchen.distanceKm+" km":kitchen.locality}{kitchen.rating>0?" · ★ "+kitchen.rating.toFixed(1):" · "+t("New kitchen")}</p>{(!hasDeliveryPin||kitchen.canDeliver!==true)&&<small className="checkout-delivery-note"><UiText text="Check delivery at checkout"/></small>}</div><FavoriteKitchenButton kitchenId={kitchen.id} initiallySaved={Boolean(kitchen.isFavorite)} compact/><button type="button" className="plain-button" onClick={()=>setSelectedKitchenId(kitchen.id)}>{t("View details")}</button></header>
      <div className="paustik-menu-card-grid">{mealRows.filter(row=>row.kitchen.id===kitchen.id).map(({meal})=>{
        const limit=Math.min(8,meal.servings);
        const count=Math.min(limit,quantities[meal.menuId??""]??1);
        const canBook=meal.servings>0&&!!meal.menuId;
        const href="/customer/kitchens/"+encodeURIComponent(kitchen.id)+"?"+new URLSearchParams(canBook?{mode:"once",meal:meal.menuId!}:{mode:"once",day:meal.serviceDate}).toString()+"#kitchen-menu";
        const line=cart?.lines.find(line=>line.kind==="meal"&&line.id===meal.menuId);
        return <CustomerMealCard key={meal.menuId??meal.id+":"+meal.mealPeriod} meal={meal} locale={locale} inCart={Boolean(line)}>
          <details><summary>{t("Ingredients & allergens")}</summary>
          <p>{meal.components.join(", ")}</p>
          <p>{t("Ingredients")} · {meal.ingredients?.join(", ")||t("Not provided")}</p>
          <p>{t("Allergens")} · {meal.allergens?.join(", ")||t("Not provided")}</p></details>
          {canBook&&cart&&!line&&<label>{t("Servings")} <select style={{minHeight:44}} value={count} onChange={e=>{const value=Number(e.target.value);setQuantities(prev=>({...prev,[meal.menuId!]:value}));}}>{Array.from({length:limit},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select> · {kitchenMoney(meal.price*count)}</label>}
          {canBook&&cart?(line?<Link className="button paustik-order-action paustik-in-cart-action" href="/customer/cart">{line.quantity} × {kitchenMoney(line.price)} · {t("Cart")}</Link>:<button type="button" className="button paustik-order-action" disabled={!cart.ready||cart.lines.length>=50} onClick={()=>cart.add({kind:"meal",id:meal.menuId!,name:meal.name,kitchen:kitchen.name,kitchenId:kitchen.id,tier:meal.tier,serviceDate:meal.serviceDate,deliveryTime:meal.deliveryTime,price:meal.price,quantity:count,min:1,max:limit})}>{t("Add to cart")}</button>):<Link className="text-link" href={href}>{t("View menu →")}</Link>}
        </CustomerMealCard>;
      })}</div>
    </section>)}</div></>:results.length>0?<><div className="kitchen-collection-heading"><p className="kitchen-result-count" role="status">{browseOnly?words("Browse only","केवल देखें","କେବଳ ଦେଖନ୍ତୁ")+" · "+results.length:t("{count} kitchens available",{count:results.length})}</p><KitchenViewSwitch view={view} onChange={setView}/></div><KitchenCardCollection view={view} count={results.length}>{results.map(k=><KitchenCard key={k.id} kitchen={k} sample={previewOnly} onSelect={previewOnly?onPreviewSelect:kitchen=>setSelectedKitchenId(kitchen.id)} mode={mode} browseOnly={browseOnly}/>)}</KitchenCardCollection></>:<div className="discovery-empty-inline" role="status"><p>{t(!available?"Kitchen availability is temporarily unavailable":activeFilters&&kitchens.length?"No kitchens match these filters":coverageUnavailable?"Delivery is not operational at this location yet":"No published meals in this area yet.")}</p><p>{t(!available?"Refresh this page to retry. Your existing orders are still available in Orders.":kitchens.length?"Try fewer filters or a different meal period.":"Check your delivery address, try another area or return when new menus are published.")}</p><a className="text-link" href={previewOnly?"/browse":"/account/settings#delivery-address"}>{t(previewOnly?"Browse kitchens":"Check postcode & location")} →</a>{activeFilters&&kitchens.length>0&&<button type="button" className="plain-button" onClick={clearFilters}>{t("Clear filters")}</button>}</div>}
    {sampleKitchens.length>0&&(!kitchens.length||!activeFilters||mode!=="all")&&<section className="pk-practice"><h3>{words("Practice kitchens","अभ्यास रसोई","ଅଭ୍ୟାସ ରୋଷେଇଘର")}</h3><p>{t("Sample kitchens, menus and subscription prices. No orders are created.")}</p><div className="kitchen-collection-heading"><KitchenViewSwitch view={view} onChange={setView}/></div><KitchenCardCollection view={view} count={sampleKitchens.length}>{sampleKitchens.map(k=><KitchenCard key={k.id} kitchen={k} sample mode={mode}/>)}</KitchenCardCollection></section>}
    {homeLayout&&!browseOpen&&kitchens.length>0&&<button className="button button-quiet customer-browse-kitchens" type="button" onClick={openBrowse}><UiText text="Browse kitchens"/> <span aria-hidden="true">→</span></button>}
    {!homeLayout&&!previewOnly&&available&&(!hasDeliveryPin||browseOnly||coverageUnavailable)&&<KitchenAreaCheck available={available} hasDeliveryPin={hasDeliveryPin} hasDeliverableKitchen={!browseOnly} areaOperational={areaOperational}/>}
    {showMeals&&<FoodMarketplace role="CUSTOMER" embeddedQuery={search}/> }
    {selectedKitchen&&<KitchenDetailsDialog key={selectedKitchen.id} kitchen={selectedKitchen} hasDeliveryPin={hasDeliveryPin} mode={mode} onDismiss={()=>setSelectedKitchenId(null)}/>}
  </section>;
}
