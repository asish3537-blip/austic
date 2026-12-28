"use client";

import Link from "next/link";
import {useEffect,useId,useRef} from "react";
import {KitchenCardCover,KitchenCuisineTags} from "./kitchen-card-cover";
import {UiText,useUiLanguage} from "./ui-language";
import {mealDisplaySubtotal} from "@/lib/meal-delivery-display";
import {kitchenMoney,kitchenMenuDate,type CustomerKitchen,type KitchenMeal} from "@/lib/customer-kitchen-types";

export function kitchenMenuHref(kitchenId:string,mode:string) {
  return "/customer/kitchens/"+encodeURIComponent(kitchenId)+(mode==="subscription"?"?mode=subscription#kitchen-subscription":mode==="once"?"?mode=once#kitchen-menu":"");
}

/** One entry per actual dish/period/price/order type, with its next published service date. */
export function kitchenMenuHighlights(meals:KitchenMeal[]) {
  const distinct=new Map<string,KitchenMeal>();
  for(const meal of [...meals].sort((a,b)=>a.serviceDate.localeCompare(b.serviceDate)||a.deliveryTime.localeCompare(b.deliveryTime))) {
    const key=JSON.stringify([meal.name,meal.mealPeriod||"LUNCH",meal.price,Boolean(meal.oneTimeOnly)]);
    if(!distinct.has(key))distinct.set(key,meal);
  }
  return [...distinct.values()];
}

export function KitchenDetailsDialog({kitchen,hasDeliveryPin,mode,onDismiss}:{kitchen:CustomerKitchen;hasDeliveryPin:boolean;mode:string;onDismiss:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null);
  const closeRef=useRef<HTMLButtonElement>(null);
  const title=useId();
  const {t,locale,language}=useUiLanguage();
  const word=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
  const meals=kitchenMenuHighlights(kitchen.meals);
  const price=meals.length?Math.min(...meals.map(m=>mealDisplaySubtotal(m.price,m.deliveryContribution))):null;
  const deliverable=hasDeliveryPin&&kitchen.canDeliver===true;
  useEffect(()=>{
    const dialog=ref.current;
    if(dialog&&!dialog.open){dialog.showModal();closeRef.current?.focus();}
  },[]);
  return <dialog ref={ref} className="kitchen-details-dialog" aria-labelledby={title} onClose={onDismiss}
    onClick={event=>{if(event.target===event.currentTarget)event.currentTarget.close();}}>
    <div className="kitchen-details-inner">
      <header className="kitchen-details-heading">
        <h2 id={title}>{kitchen.name}</h2>
        <button ref={closeRef} className="kitchen-details-close" type="button" aria-label={t("Close")} onClick={()=>ref.current?.close()}>×</button>
      </header>
      <div className="kitchen-details-scroll">
        <KitchenCardCover name={kitchen.name} image={kitchen.profileImage} kind={kitchen.imageKind} tier={meals[0]?.tier}/>
        <div className="kitchen-details-identity">
          <div><strong><UiText text="By"/> {kitchen.motherName}</strong><p>{[kitchen.locality,kitchen.city].filter(Boolean).join(", ")}</p></div>
          <span className="kitchen-details-rating">{kitchen.rating>0?"★ "+kitchen.rating.toFixed(1):t("New")}</span>
        </div>
        <KitchenCuisineTags cuisine={kitchen.cuisine} hasVeg={meals.some(m=>m.category!=="NON_VEGETARIAN")} hasNonVeg={meals.some(m=>m.category==="NON_VEGETARIAN")}/>
        <div className="kitchen-details-meta">
          {price!==null&&<span><UiText text="From"/> <strong>{kitchenMoney(price)}</strong></span>}
          {kitchen.distanceKm!==undefined&&<span>~{kitchen.distanceKm} <UiText text="km"/></span>}
          <span className={deliverable?"is-deliverable":"is-browse-only"}><UiText text={deliverable?"Delivery available":"Browse only"}/></span>
        </div>
        {!deliverable&&<p className="kitchen-details-location"><UiText text={!hasDeliveryPin?"Set your map pin to confirm delivery to your address.":"You can still explore menus and prices."}/></p>}
        <h3>{word("Published meals","प्रकाशित भोजन","ପ୍ରକାଶିତ ଖାଦ୍ୟ")} · {meals.length}</h3>
        {meals.length?<ul className="kitchen-details-meals">{meals.map((meal,index)=><li key={meal.id+":"+index}>
          <div><strong>{meal.name}</strong><small>{kitchenMenuDate(meal.serviceDate,locale)} · {meal.deliveryTime} IST</small></div>
          <strong>{kitchenMoney(mealDisplaySubtotal(meal.price,meal.deliveryContribution))}</strong>{!!meal.deliveryContribution&&<small><UiText text="Includes estimated ASAP delivery contribution"/> {kitchenMoney(meal.deliveryContribution)}</small>}
        </li>)}</ul>:<p><UiText text="Menu coming soon"/></p>}
      </div>
      <footer className="kitchen-details-footer">
        <Link className="button kitchen-details-menu" href={kitchenMenuHref(kitchen.id,mode)}><UiText text="View menu"/> →</Link>
        {!deliverable&&<Link className="kitchen-details-address" href="/account/settings#delivery-address"><UiText text="Check delivery address"/> →</Link>}
      </footer>
    </div>
  </dialog>;
}
