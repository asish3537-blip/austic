"use client";
import {MealLayoutToggle,type MealLayout} from "./meal-layout";
import {MealQuantity} from "./meal-quantity";

import {CatalogDetail} from "@/components/catalog-detail";
import {CatalogMealFacts} from "@/components/catalog-meal";
import {CustomerMealCard} from "@/components/customer-meal-card";
import { BulkMealRequest } from "@/components/bulk-bookings";
import { UiText,useUiLanguage } from "@/components/ui-language";
import { useEffect, useState } from "react";
import { selectMenuMeals } from "@/lib/menu-selection";
import Link from "next/link";
import {useCustomerCart} from "@/components/customer-cart-provider";
import {lineKey} from "@/lib/customer-cart";
import {mealWeek} from "@/lib/meal-week";
import { kitchenMenuDate, type KitchenMeal } from "@/lib/customer-kitchen-types";

export function KitchenMenu({ meals, sample, canOrder,canRequestBulk=canOrder,kitchenId,kitchenName,initialQuery="",initialMenuId,initialDay }: { kitchenId:string; kitchenName:string; initialQuery?:string;initialMenuId?:string;initialDay?:string;meals: KitchenMeal[]; sample: boolean; canOrder: boolean;canRequestBulk?:boolean }) {
  const {locale,t}=useUiLanguage();
  const days = [...new Set(meals.map((meal) => meal.serviceDate))].sort();
  const selected = !sample?meals.find(m=>m.menuId===initialMenuId&&m.servings>0):undefined;
  const [selectedDay, setSelectedDay] = useState(selected?.serviceDate??(days.includes(initialDay??"")?initialDay!:days[0]??""));
  const [mealView,setMealView]=useState<MealLayout>("list");
  const [period,setPeriod]=useState("ALL");
  const [diet, setDiet] = useState("all");
  const [query, setQuery] = useState(initialQuery);
  const resetFilters = () => { setDiet("all"); setPeriod("ALL"); setQuery(""); };
  const activeDay = days.includes(selectedDay) ? selectedDay : days[0];
  const dayMeals = selectMenuMeals(meals, { day: activeDay, query, period, diet });

  const cart=useCustomerCart();
  const ready=cart?.ready;
  const add=cart?.add;
  const selectedId=selected?.menuId;
  // The old ?meal= handoff opened a specific selection; preserve it without changing checkout.
  useEffect(()=>{
    if(!canOrder||!ready||!add||!selectedId||!selected)return;
    if(cart?.lines.some(line=>line.kind==="meal"&&line.id===selectedId))return;
    add({kind:"meal",id:selectedId,name:selected.name,kitchen:kitchenName,kitchenId,tier:selected.tier,mealPeriod:selected.mealPeriod,serviceDate:selected.serviceDate,deliveryTime:selected.deliveryTime,price:selected.price,deliveryEstimate:selected.deliveryEstimate,deliveryContribution:selected.deliveryContribution,quantity:1,min:1,max:Math.min(5,selected.servings)});
    // The cart updates after adding; don't re-add an item removed after mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[ready,selectedId,canOrder]);
  function isAdded(meal:KitchenMeal){return Boolean(cart?.lines.some(line=>lineKey(line)==="meal:"+meal.menuId));}
  function addButton(meal:KitchenMeal){
    if(sample||!meal.menuId||!canOrder)return null;
    const same=isAdded(meal);
    if(same)return <><MealQuantity id={meal.menuId!} stock={meal.servings}/><Link className="button paustik-order-action" href="/customer/cart"><UiText text="View cart"/> →</Link></>;
    return <button type="button" className="button meal-add paustik-order-action" disabled={!cart?.ready||meal.servings<1||cart.lines.length>=50} onClick={()=>{
      cart?.add({kind:"meal",id:meal.menuId!,name:meal.name,kitchen:kitchenName,kitchenId,tier:meal.tier,mealPeriod:meal.mealPeriod,serviceDate:meal.serviceDate,deliveryTime:meal.deliveryTime,price:meal.price,deliveryEstimate:meal.deliveryEstimate,deliveryContribution:meal.deliveryContribution,quantity:1,min:1,max:Math.min(5,meal.servings)});
    }}><UiText text={meal.servings<1?"Sold out":"Add to cart"}/></button>;
  }
  return <section className="kitchen-menu-section" aria-labelledby="kitchen-menu-heading">
    <div className="pk-daily-calendar"><h2 id="kitchen-menu-heading">{mealWeek(days,locale)?.title??t("Order food")}</h2>{mealWeek(days,locale)&&<small>{mealWeek(days,locale)?.range}</small>}
    <div className="kitchen-date-tabs" role="group" aria-label={t("Menu delivery date")}>{days.map((day) => <button key={day} type="button" aria-pressed={activeDay === day} onClick={() => setSelectedDay(day)}>{kitchenMenuDate(day,locale)}</button>)}</div></div>
    <div className="pk-periods" role="group" aria-label={t("Meal period")}>
      {["ALL","BREAKFAST","LUNCH","DINNER"].map((p,index)=><button key={p} type="button" aria-pressed={period===p} onClick={()=>{
        setPeriod(p);
        if(p!=="ALL"&&!meals.some(m=>m.serviceDate===activeDay&&(m.mealPeriod??"LUNCH")===p)){
          const first=days.find(date=>meals.some(m=>m.serviceDate===date&&(m.mealPeriod??"LUNCH")===p));
          if(first)setSelectedDay(first);
        }
      }}>{t(["All","Breakfast","Lunch","Dinner"][index])}</button>)}
    </div>
    <div className="kitchen-section-heading"><div><strong><UiText text="Order food"/></strong></div><label className="kitchen-diet-select"><UiText text="Meal preference"/><select value={diet} onChange={(event) => setDiet(event.target.value)}><option value="all"><UiText text={"All meals"}/></option><option value="veg"><UiText text={"Vegetarian"}/></option><option value="nonveg"><UiText text={"Non-vegetarian"}/></option></select></label></div>
    {!sample&&!canOrder&&<p className="form-note"><UiText text="You can still explore menus and prices."/> <Link href="/account/settings#delivery-address"><UiText text="Delivery address"/> →</Link></p>}
    {!sample&&cart&&cart.lines.length>0&&<Link href="/customer/cart" className="paustik-cart-summary pk-menu-cart" aria-live="polite"><UiText text="View cart"/> <span className="paustik-cart-count">{cart.lines.reduce((n,l)=>n+l.quantity,0)}</span></Link>}
    {initialQuery&&<p className="repeat-review-note"><UiText text="Review current price, menu dates and availability before confirming. Your previous order will not be copied automatically."/></p>}
    <label className="menu-search"><UiText text="Search meals"/><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t("Search meals")}/></label>
    {(query || diet !== "all" || period !== "ALL") && <button type="button" className="button button-small" onClick={resetFilters}><UiText text="Clear filters"/></button>}

    <p className="kitchen-result-count" role="status">{dayMeals.length} <UiText text={dayMeals.length === 1 ? "meal" : "meals"}/>{" "}<UiText text={"for"}/>{" "}{activeDay ? kitchenMenuDate(activeDay,locale) : t("this week")}</p>
    {dayMeals.length > 0 ? <><MealLayoutToggle view={mealView} onChange={setMealView}/><div className="paustik-menu-card-grid pk-meal-layout" data-view={mealView}>{dayMeals.map((meal) => <CustomerMealCard meal={meal} locale={locale} sample={sample} unavailable={!sample&&!canOrder} inCart={isAdded(meal)} compactHome key={meal.menuId ?? meal.id} detail={<CatalogDetail title={t(meal.name)} wholeCard>{()=><>
        <CatalogMealFacts meal={meal} locale={locale} sample={sample}/>
        <div className="pk-meal-modal-actions">{addButton(meal)}</div>
        {!sample && meal.menuId && canRequestBulk && <BulkMealRequest menuId={meal.menuId} stock={meal.servings}/>}
      </>}</CatalogDetail>}/> )}</div></> : <div className="kitchen-empty"><h3><UiText text={days.length?"No meals match that preference on this day":"No published meals yet"}/></h3><p><UiText text={days.length?"Choose another day or select “All meals”.":"Check another kitchen or return later for a newly published menu."}/></p>{days.length>0&&<button type="button" className="button" onClick={resetFilters}><UiText text="Clear filters"/></button>}<a className="text-link" href="/customer/dashboard#customer-discover"><UiText text="Explore kitchens"/> →</a></div>}
  </section>;
}
