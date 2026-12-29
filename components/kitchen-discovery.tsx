"use client";
import "./order-choice.css";
import {CatalogDetail} from "./catalog-detail";
import {CatalogMealFacts} from "./catalog-meal";

import {useOfferWords} from "./coupon-shelf";
import {useCustomerCart} from "@/components/customer-cart-provider";
import {CustomerMealCard} from "@/components/customer-meal-card";
import {WeeklyPlanPicker} from "./weekly-plan-picker";

import { KitchenAvatar } from "@/components/kitchen-avatar";
import Link from "next/link";
import { useState,useEffect,useRef } from "react";
import { FavoriteKitchenButton } from "@/components/customer-marketplace-controls";
import {mealDisplaySubtotal} from "@/lib/meal-delivery-display";
import {cartDisplayLine,cartDisplaySubtotal} from "@/lib/customer-cart";
import { kitchenMoney, type CustomerKitchen } from "@/lib/customer-kitchen-types";
import {KitchenAreaCheck} from "./kitchen-area-check";
import {filterCustomerKitchens} from "@/lib/customer-discovery-filters";
import {KitchenCardCollection} from "./kitchen-card-collection";
import {KitchenDetailsDialog,kitchenMenuHref} from "./kitchen-details-dialog";
import {UiText,useUiLanguage} from "@/components/ui-language";

type Diet = "all" | "vegetarian" | "non-vegetarian";

function KitchenCard({ kitchen, sample, onSelect,mode="all",browseOnly=false }: { kitchen: CustomerKitchen; sample: boolean; onSelect?: (kitchen: CustomerKitchen) => void;mode?:string;browseOnly?:boolean }) {
  const {t}=useUiLanguage();
  const singles=kitchen.meals.filter(m=>m.oneTimeOnly&&m.servings>0);
  const isPlan=mode==="subscription"||(mode==="all"&&!singles.length&&kitchen.meals.some(m=>!m.oneTimeOnly));
  const choices=isPlan?kitchen.meals.filter(m=>!m.oneTimeOnly&&m.servings>0):singles;
  const price=choices.length?Math.min(...choices.map(m=>mealDisplaySubtotal(m.price,m.deliveryContribution))):null;
  const deliveryLabel = sample ? "Sample · no booking" : (browseOnly || kitchen.canDeliver === false) ? "Browse only" : null;
  const dialog=sample&&onSelect?onSelect:null;
  const nextMeal=choices.slice()
    .sort((a,b)=>a.serviceDate.localeCompare(b.serviceDate)||a.deliveryTime.localeCompare(b.deliveryTime))[0];
  const cover=/paneer|roti|paratha/i.test(nextMeal?.name??"")?1:
    /rice|dal|thali/i.test(nextMeal?.name??"")?0:2;
  const content=<><span aria-hidden="true" className={"pk-cover pantry-art art-"+cover}/>
  <span className="pk-summary">
    <strong>{kitchen.name}</strong>
    {nextMeal&&<span className="pk-dish">{t(nextMeal.name)}</span>}
    <span>{[kitchen.locality||kitchen.city,kitchen.distanceKm!=null?kitchen.distanceKm+" km":""].filter(Boolean).join(" · ")}</span>
    <span className="pk-rate"><b>{kitchen.rating>0?"★ "+kitchen.rating.toFixed(1):t("New kitchen")}</b>
      {price!==null?<span>{t("From")} <strong>{kitchenMoney(price)}</strong></span>:t("Menu coming soon")}</span>
    {deliveryLabel&&<small>{t(deliveryLabel)}</small>}
  </span></>;
  return <article className="pk-kitchen">
    {dialog?<button type="button" className="pk-open" aria-haspopup="dialog" onClick={()=>dialog(kitchen)}>{content}<span className="pk-more">{t("View details")} →</span></button>:
      <Link className="pk-open" href={kitchenMenuHref(kitchen.id,isPlan?"subscription":"once")}>{content}<span className="pk-more">{t(isPlan&&!sample?"Choose plan":"View menu")} →</span></Link>}
    {!sample&&<div className="pk-save"><FavoriteKitchenButton kitchenId={kitchen.id} initiallySaved={Boolean(kitchen.isFavorite)} compact/></div>}
    
  </article>;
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
  const filteredResults=filterCustomerKitchens(newOnly?kitchens.filter(k=>k.canDeliver===true&&k.joinedAt):kitchens,{query:search,diet,savedOnly,period,cuisine,maxPrice:maxPrice||Infinity,servings,sort,mode,showPartialPlans:!previewOnly});
  const nearby=filteredResults.filter(k=>hasDeliveryPin&&k.canDeliver===true);
  const results=mode==="all"&&homeLayout&&!browseOpen&&nearby.length?nearby:filteredResults;
  const [chosenKitchen,setChosenKitchen]=useState("");
  const planKitchens=mode==="subscription"&&!previewOnly?results.filter(k=>k.meals.some(m=>!m.oneTimeOnly&&m.servings>0&&m.menuId)):[];
  const planKitchen=planKitchens.find(k=>k.id===chosenKitchen)??planKitchens.find(k=>k.canDeliver&&k.meals.some(m=>!m.oneTimeOnly&&new Set(k.meals.filter(d=>!d.oneTimeOnly&&d.mealPeriod===m.mealPeriod&&d.servings>0).map(d=>d.serviceDate)).size>=3))??planKitchens[0];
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
    <div className="kitchen-section-heading"><div><h2 id="nearby-kitchens-title">{mode==="subscription"?t("Meal plans"):showMeals?t("Order food"):homeLayout&&!browseOpen?t(nearby.length?"Kitchens near you":"Explore mother-led kitchens"):browseOnly?words("Browse kitchens","रसोई देखें","ରୋଷେଇଘର ଦେଖନ୍ତୁ"):t(hasDeliveryPin?"Kitchens near you":"Explore mother-led kitchens")}</h2>{previewOnly&&deliveryArea&&<small>{deliveryArea}</small>}</div><Link className="text-link" href="/help#customer-workspace">{t("Help")} ↗</Link></div>

    {kitchens.length>0&&browseOpen&&<div className="kitchen-filters compact-discovery-filters" id={homeLayout?"customer-browse-filters":undefined}>
     <label className="kitchen-search"><span className="visually-hidden">{t("Search kitchens or meals")}</span><input ref={searchInput} type="search" placeholder={t("Search kitchens or meals")} value={search} onChange={e=>setSearch(e.target.value)}/></label>
     <details className="discovery-more-filters"><summary>{t("Filters")}{activeFilters&&<span aria-hidden="true"> ·</span>}</summary><div>
      <label>{t("Order type")}<select value={mode} onChange={e=>setMode(e.target.value)}><option value="all">{t("All meals")}</option><option value="subscription">{t("Meal subscriptions")}</option><option value="once">{t("One-time meals")}</option></select></label>
      {!showMeals&&<label>{t("Meal period")}<select value={period} onChange={e=>setPeriod(e.target.value)}><option value="ALL">{t("All periods")}</option><option value="BREAKFAST">{t("Good morning · Breakfast")}</option><option value="LUNCH">{t("Good afternoon · Lunch")}</option><option value="DINNER">{t("Good evening · Dinner")}</option></select></label>}
      <label>{t("Cuisine")}<select value={cuisine} onChange={e=>setCuisine(e.target.value)}><option value="">{t("All cuisines")}</option>{[...new Set(kitchens.map(k=>k.cuisine))].sort().map(c=><option key={c}>{c}</option>)}</select></label>
      <label>{t("Servings needed")}<select value={servings} onChange={e=>setServings(Number(e.target.value))}>
        <option value={0}>{t("Any number of servings")}</option>
        {Array.from({length:5},(_,index)=>index+1).map(count=><option value={count} key={count}>{count}</option>)}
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
    {showMeals&&<div className="pk-periods" role="group" aria-label={t("Meal period")}>
      {["ALL","BREAKFAST","LUNCH","DINNER"].map((value,i)=><button type="button" key={value} aria-pressed={period===value} onClick={()=>setPeriod(value)}>{t(["All","Breakfast","Lunch","Dinner"][i])}</button>)}
    </div>}
    {showMeals&&<nav className="pk-catalog-links"><Link className="button button-secondary" href={search.trim()?"/customer/marketplace?product="+encodeURIComponent(search.trim()):"/customer/marketplace"}>{t("Paustik Pantry")} →</Link>{!cart?.lines.length&&<Link className="button" href="/customer/cart">{t("Cart")}</Link>}</nav>}
    {showMeals&&!!cart?.lines.length&&<aside className="pk-cart-dock">
      <Link href="/customer/cart"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 3h3l3 12h11l3-9H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg>
      <span aria-live="polite" aria-atomic="true"><b>{cart.lines.reduce((n,l)=>n+l.quantity,0)}</b> {t("Review cart")} · {kitchenMoney(cartDisplaySubtotal(cart.lines))}</span> →</Link>
    </aside>}
    {showMeals&&mealRows.length>0&&browseOnly&&<p className="form-note"><UiText text="You can still explore menus and prices."/> <Link className="text-link" href="/account/settings#delivery-address">{t("Check delivery address")} →</Link></p>}
    {showMeals && !mealRows.length ? <div className="discovery-empty-inline" role="status">
      <p>{t(!available ? "Kitchen availability is temporarily unavailable" : !hasDeliveryPin ? "Check if Paustik operates in your area" : coverageUnavailable ? "Delivery is not operational at this location yet" : "No single meals available for this address right now.")}</p>
      <Link className="text-link" href="/account/settings#delivery-address">{t("Check delivery address")} →</Link>
      {activeFilters && kitchens.length > 0 && <button type="button" className="plain-button" onClick={clearFilters}>{t("Clear filters")}</button>}
    </div> : showMeals ? <><p className="kitchen-result-count" role="status">{mealRows.length} <UiText text="meals"/></p><div className="paustik-kitchen-meal-groups">{results.filter(k=>mealRows.some(row=>row.kitchen.id===k.id)).map(kitchen=><section className="paustik-kitchen-meal-group" key={kitchen.id}>
      <header className="paustik-menu-kitchen-heading"><KitchenAvatar name={kitchen.motherName} image={kitchen.profileImage} kind={kitchen.imageKind}/><div><h3>{kitchen.name} <span className="paustik-menu-approved"><UiText text="Approved kitchen"/></span></h3><p>{kitchen.distanceKm!=null?kitchen.distanceKm+" km":kitchen.locality}{kitchen.rating>0?" · ★ "+kitchen.rating.toFixed(1):" · "+t("New kitchen")}</p>{(!hasDeliveryPin||kitchen.canDeliver!==true)&&<small className="checkout-delivery-note"><UiText text="Check delivery at checkout"/></small>}</div><FavoriteKitchenButton kitchenId={kitchen.id} initiallySaved={Boolean(kitchen.isFavorite)} compact/><button type="button" className="plain-button" onClick={()=>setSelectedKitchenId(kitchen.id)}>{t("View details")}</button></header>
      <div className="paustik-menu-card-grid">{mealRows.filter(row=>row.kitchen.id===kitchen.id).map(({meal})=>{
        const limit=Math.min(5,meal.servings);
        const count=Math.min(limit,quantities[meal.menuId??""]??1);
        const canBook=hasDeliveryPin&&kitchen.canDeliver===true&&meal.servings>0&&!!meal.menuId;
        const href="/customer/kitchens/"+encodeURIComponent(kitchen.id)+"?"+new URLSearchParams(canBook?{mode:"once",meal:meal.menuId!}:{mode:"once",day:meal.serviceDate}).toString()+"#kitchen-menu";
        const line=cart?.lines.find(line=>line.kind==="meal"&&line.id===meal.menuId);
        return <CustomerMealCard key={meal.menuId??meal.id+":"+meal.mealPeriod} meal={meal} locale={locale} unavailable={!hasDeliveryPin||kitchen.canDeliver!==true} inCart={Boolean(line)}>
          <CatalogDetail title={t(meal.name)}>{close=><>
            <CatalogMealFacts meal={meal} locale={locale} sample={false}/>
          {canBook&&cart&&!line&&<label className="pk-quantity"><span>{t("Servings")}</span><select aria-label={t("Servings")+" · "+meal.name} value={count} onChange={e=>{const value=Number(e.target.value);setQuantities(prev=>({...prev,[meal.menuId!]:value}));}}>{Array.from({length:limit},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select><output aria-live="polite">{kitchenMoney(mealDisplaySubtotal(meal.price,meal.deliveryContribution,count))}</output></label>}
            <div className="meal-add-bar">
          {canBook&&cart?(line?<Link className="button paustik-order-action paustik-in-cart-action" href="/customer/cart">{line.quantity} · {kitchenMoney(cartDisplayLine(line))} · {t("Cart")}</Link>:<button type="button" className="button paustik-order-action" disabled={!cart.ready||cart.lines.length>=50} onClick={()=>{cart.add({kind:"meal",id:meal.menuId!,name:meal.name,kitchen:kitchen.name,kitchenId:kitchen.id,tier:meal.tier,mealPeriod:meal.mealPeriod,serviceDate:meal.serviceDate,deliveryTime:meal.deliveryTime,price:meal.price,deliveryEstimate:meal.deliveryEstimate,deliveryContribution:meal.deliveryContribution,quantity:count,min:1,max:limit});close()}}>{t("Add to cart")}</button>):<Link className="text-link" href={href}>{t("View menu →")}</Link>}
            </div>
          </>}</CatalogDetail>
          {canBook&&cart?(line?<Link className="button paustik-order-action paustik-in-cart-action" href="/customer/cart">{line.quantity} · {kitchenMoney(cartDisplayLine(line))} · {t("Cart")}</Link>:<button type="button" className="button paustik-order-action" disabled={!cart.ready||cart.lines.length>=50} onClick={()=>cart.add({kind:"meal",id:meal.menuId!,name:meal.name,kitchen:kitchen.name,kitchenId:kitchen.id,tier:meal.tier,mealPeriod:meal.mealPeriod,serviceDate:meal.serviceDate,deliveryTime:meal.deliveryTime,price:meal.price,deliveryEstimate:meal.deliveryEstimate,deliveryContribution:meal.deliveryContribution,quantity:count,min:1,max:limit})}>{t("Add to cart")}{count>1?" × "+count:""}</button>):<Link className="text-link" href={href}>{t("View menu →")}</Link>}
        </CustomerMealCard>;
      })}</div>
    </section>)}</div></>:planKitchen?<section className="kitchen-subscription-section">
      <div className="pk-kitchen-select">
        <KitchenAvatar name={planKitchen.motherName} image={planKitchen.profileImage} kind={planKitchen.imageKind}/>
        <label>{t("Mother Kitchen")}
          <select value={planKitchen.id} onChange={e=>setChosenKitchen(e.target.value)}>
            {planKitchens.map(k=><option key={k.id} value={k.id}>{k.name} · {k.distanceKm!=null?k.distanceKm+" km":k.locality}</option>)}
          </select>
          <small>{planKitchen.rating>0?"★ "+planKitchen.rating.toFixed(1):t("New kitchen")}</small>
        </label>
        <FavoriteKitchenButton key={planKitchen.id} kitchenId={planKitchen.id} initiallySaved={Boolean(planKitchen.isFavorite)} compact/>
        <button type="button" className="plain-button" onClick={()=>setSelectedKitchenId(planKitchen.id)}>{t("View details")}</button>
      </div>
      <WeeklyPlanPicker key={planKitchen.id} kitchenName={planKitchen.name} kitchenId={planKitchen.id}
        canReserve={hasDeliveryPin&&planKitchen.canDeliver===true}
        menus={planKitchen.meals.filter(m=>!m.oneTimeOnly&&m.menuId).map(m=>({...m,mealId:m.id,menuId:m.menuId!}))}/>
    </section>:results.length>0?<><div className="kitchen-collection-heading"><p className="kitchen-result-count" role="status">{browseOnly?words("Browse only","केवल देखें","କେବଳ ଦେଖନ୍ତୁ")+" · "+results.length:t("{count} kitchens available",{count:results.length})}</p></div><KitchenCardCollection view="grid" count={results.length}>{results.map(k=><KitchenCard key={k.id} kitchen={k} sample={previewOnly} onSelect={previewOnly?onPreviewSelect:kitchen=>setSelectedKitchenId(kitchen.id)} mode={mode} browseOnly={browseOnly}/>)}</KitchenCardCollection></>:<div className="discovery-empty-inline" role="status"><p>{t(!available?"Kitchen availability is temporarily unavailable":activeFilters&&kitchens.length?"No kitchens match these filters":coverageUnavailable?"Delivery is not operational at this location yet":"No published meals in this area yet.")}</p><p>{t(!available?"Refresh this page to retry. Your existing orders are still available in Orders.":kitchens.length?"Try fewer filters or a different meal period.":"Check your delivery address, try another area or return when new menus are published.")}</p><a className="text-link" href={previewOnly?"/browse":"/account/settings#delivery-address"}>{t(previewOnly?"Browse kitchens":"Check postcode & location")} →</a>{activeFilters&&kitchens.length>0&&<button type="button" className="plain-button" onClick={clearFilters}>{t("Clear filters")}</button>}</div>}
    {sampleKitchens.length>0&&(!kitchens.length||!activeFilters||mode!=="all")&&<section className="pk-practice"><h3>{words("Practice kitchens","अभ्यास रसोई","ଅଭ୍ୟାସ ରୋଷେଇଘର")}</h3><p>{t("Sample kitchens, menus and subscription prices. No orders are created.")}</p><KitchenCardCollection view="grid" count={sampleKitchens.length}>{sampleKitchens.map(k=><KitchenCard key={k.id} kitchen={k} sample mode={mode}/>)}</KitchenCardCollection></section>}
    {homeLayout&&!browseOpen&&kitchens.length>0&&<button className="button button-quiet customer-browse-kitchens" type="button" onClick={openBrowse}><UiText text="Browse kitchens"/> <span aria-hidden="true">→</span></button>}
    {!homeLayout&&!previewOnly&&available&&(!hasDeliveryPin||browseOnly||coverageUnavailable)&&<KitchenAreaCheck available={available} hasDeliveryPin={hasDeliveryPin} hasDeliverableKitchen={!browseOnly} areaOperational={areaOperational}/>}

    {selectedKitchen&&<KitchenDetailsDialog key={selectedKitchen.id} kitchen={selectedKitchen} hasDeliveryPin={hasDeliveryPin} mode={mode} onDismiss={()=>setSelectedKitchenId(null)}/>}
  </section>;
}
