"use client";

import {CatalogDetail} from "@/components/catalog-detail";
import {CatalogMealFacts, MealCatalogPhoto} from "@/components/catalog-meal";
import { BulkMealRequest } from "@/components/bulk-bookings";
import { UiText,useUiLanguage } from "@/components/ui-language";
import { useEffect, useState } from "react";
import { selectMenuMeals } from "@/lib/menu-selection";
import { PlaceOrderButton, CustomerDeliveryPin } from "@/components/customer-marketplace-controls";
import { kitchenMenuDate, kitchenMoney, mealCategoryLabel, type KitchenMeal } from "@/lib/customer-kitchen-types";

function openCart(dialog:HTMLDialogElement|null){
  if(dialog && !dialog.open)dialog.showModal();
}

export function KitchenMenu({ meals, sample, canOrder,cartKey,hasPin,initialQuery="",initialMenuId,initialDay }: { cartKey:string; hasPin:boolean; initialQuery?:string;initialMenuId?:string;initialDay?:string;meals: KitchenMeal[]; sample: boolean; canOrder: boolean }) {
  const {locale,t}=useUiLanguage();
  const days = [...new Set(meals.map((meal) => meal.serviceDate))].sort();
  const selected = !sample&&canOrder?meals.find(m=>m.menuId===initialMenuId&&m.servings>0):undefined;
  const [selectedDay, setSelectedDay] = useState(selected?.serviceDate??(days.includes(initialDay??"")?initialDay!:days[0]??""));
  const [period,setPeriod]=useState("ALL");
  const [diet, setDiet] = useState("all");
  const [query, setQuery] = useState(initialQuery);
  const resetFilters = () => { setDiet("all"); setPeriod("ALL"); setQuery(""); };
  const activeDay = days.includes(selectedDay) ? selectedDay : days[0];
  const dayMeals = selectMenuMeals(meals, { day: activeDay, query, period, diet });

  const [item,setItem] = useState<{id:string;quantity:number}|null>(selected?.menuId?{id:selected.menuId,quantity:1}:null);
  const [cartOpen,setCartOpen] = useState(Boolean(selected?.menuId));
  const current = meals.find(meal=>meal.menuId && meal.menuId===item?.id);
  useEffect(()=>{
    try {
      if(initialMenuId&&selected?.menuId){sessionStorage.setItem(cartKey,JSON.stringify({id:selected.menuId,quantity:1}));return;}
      const saved=JSON.parse(sessionStorage.getItem(cartKey)||"null");
      if(saved && typeof saved.id==="string" && Number.isInteger(saved.quantity) && saved.quantity>0 && saved.quantity<=8){
        const timer=window.setTimeout(()=>setItem(saved),0);
        return ()=>window.clearTimeout(timer);
      }
    } catch { /* The cart also works in memory. */ }
  },[cartKey,initialMenuId,selected?.menuId]);
  function save(next:typeof item){
    setItem(next);
    try {
      if(next)sessionStorage.setItem(cartKey,JSON.stringify(next));
      else sessionStorage.removeItem(cartKey);
    }catch { /* Device storage may be unavailable. */ }
  }
  function addButton(meal:KitchenMeal,close?:()=>void){
    const id=meal.menuId;
    if(sample||!id)return null;
    const same=current?.menuId===id;
    return <button type="button" className="button meal-add" disabled={meal.servings<1} onClick={()=>{
      close?.();
      if(!same)save({id,quantity:1});
      setCartOpen(true);
    }}><UiText text={meal.servings<1?"Sold out":same?"View cart":current?"Replace cart item":"Add to cart"}/></button>;
  }
  const quantity=Math.min(current?.servings??0,item?.quantity??1);

  return <section className="kitchen-menu-section" id="kitchen-menu" aria-labelledby="kitchen-menu-heading">
    <div className="kitchen-section-heading"><div><h2 id="kitchen-menu-heading"><UiText text="One-time meals"/></h2><p><UiText text={"Pick a meal and delivery date for a single order."}/></p></div><label className="kitchen-diet-select"><UiText text="Meal preference"/><select value={diet} onChange={(event) => setDiet(event.target.value)}><option value="all"><UiText text={"All meals"}/></option><option value="veg"><UiText text={"Vegetarian"}/></option><option value="nonveg"><UiText text={"Non-vegetarian"}/></option></select></label></div>
    {initialQuery&&<p className="repeat-review-note"><UiText text="Review current price, menu dates and availability before confirming. Your previous order will not be copied automatically."/></p>}
    <label className="menu-search"><UiText text="Search meals"/><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t("Search meals")}/></label>
    {dayMeals.length > 0 && (query || diet !== "all" || period !== "ALL") && <button type="button" className="button button-small" onClick={resetFilters}><UiText text="Clear filters"/></button>}
    <label><UiText text={"Meal period"}/><select value={period} onChange={e=>setPeriod(e.target.value)}><option value="ALL"><UiText text={"All periods"}/></option><option value="BREAKFAST"><UiText text={"Breakfast"}/></option><option value="LUNCH"><UiText text={"Lunch"}/></option><option value="DINNER"><UiText text={"Light dinner"}/></option></select></label><div className="kitchen-date-tabs" role="group" aria-label={t("Menu delivery date")}>{days.map((day) => <button key={day} type="button" aria-pressed={activeDay === day} onClick={() => setSelectedDay(day)}>{kitchenMenuDate(day,locale)}</button>)}</div>
    <p className="kitchen-result-count" role="status">{dayMeals.length} <UiText text={dayMeals.length === 1 ? "meal" : "meals"}/>{" "}<UiText text={"for"}/>{" "}{activeDay ? kitchenMenuDate(activeDay,locale) : t("this week")}</p>
    {dayMeals.length > 0 ? <div className="kitchen-menu-grid single-meal-menu-list">{dayMeals.map((meal) => <article className="customer-compact-meal" key={meal.menuId ?? meal.id}>
      <CatalogDetail title={t(meal.name)} triggerContent={<>
        <MealCatalogPhoto tier={meal.tier}/>
        <span className="customer-compact-meal-copy"><strong>{t(meal.name)}</strong><small>{kitchenMoney(meal.price)} · {meal.deliveryTime} IST · <UiText text={sample?"Sample availability":"{count} servings left"} values={{count:meal.servings}}/></small><small><UiText text={mealCategoryLabel(meal.category)}/>{meal.oneTimeOnly&&<> · <UiText text="One-time special"/></>}</small></span>
        <span className="customer-compact-chevron" aria-hidden="true">›</span>
      </>}>{close=><>
        <CatalogMealFacts meal={meal} locale={locale} sample={sample}/>
        <div className="meal-add-bar">{addButton(meal,close)}</div>
        {!sample && meal.menuId && canOrder && <BulkMealRequest menuId={meal.menuId} stock={meal.servings}/>}
      </>}</CatalogDetail>
    </article>)}</div> : <div className="kitchen-empty"><h3><UiText text={days.length?"No meals match that preference on this day":"No published meals yet"}/></h3><p><UiText text={days.length?"Choose another day or select “All meals”.":"Check another kitchen or return later for a newly published menu."}/></p>{days.length>0&&<button type="button" className="button" onClick={resetFilters}><UiText text="Clear filters"/></button>}<a className="text-link" href="/customer/dashboard#customer-discover"><UiText text="Explore kitchens"/> →</a></div>}
    {!sample && current && item && <>
      <button className="button cart-dock" type="button" onClick={()=>setCartOpen(true)}>
        <UiText text="View cart"/> · {quantity} × {t(current.name)} · {kitchenMoney(quantity*current.price)}
      </button>
      {cartOpen && <dialog ref={openCart} className="meal-checkout-panel meal-order-modal cart-review" onClose={event=>{if(event.target===event.currentTarget)setCartOpen(false);}} aria-label={t("Cart")}>
        <header className="meal-order-modal-header">
          <h2>{t("Cart")}</h2>
          <button type="button" className="meal-order-modal-back" onClick={()=>setCartOpen(false)}>{t("Back to menu")}</button>
        </header>
        <div className="meal-order-modal-body">
        <div className="meal-order-item"><strong>{t(current.name)}</strong>
          <p>{kitchenMenuDate(current.serviceDate,locale)} · {current.deliveryTime} IST</p>
        </div>
        <label>{t("Servings")}<select value={quantity} onChange={e=>save({...item,quantity:Number(e.target.value)})}>
          {Array.from({length:Math.min(8,current.servings)},(_,n)=><option key={n} value={n+1}>{n+1}</option>)}
        </select></label>
        <p>{t("Food")} · {kitchenMoney(current.price*quantity)}</p>
        <button type="button" className="plain-button" onClick={()=>{save(null);setCartOpen(false);}}>{t("Remove")}</button>
        {!canOrder && <CustomerDeliveryPin initialPinned={hasPin} manage/>}
        <a className="text-link" href="/account/settings#delivery-address">{t("Delivery address")} →</a>
        {canOrder && quantity>0 && <PlaceOrderButton key={item.id} menuId={item.id} quantity={quantity} mealName={t(current.name)} serviceDate={kitchenMenuDate(current.serviceDate,locale)} onOrdered={()=>{save(null);setCartOpen(false);}}/>}
        </div>
      </dialog>}
    </>}
  </section>;
}
