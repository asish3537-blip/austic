import type { ReactNode } from "react";
import {mealDisplaySubtotal} from "@/lib/meal-delivery-display";
import { MealCatalogPhoto } from "./catalog-meal";
import { MealDietMark } from "./kitchen-diet-marks";
import { UiText } from "./ui-language";
import { kitchenMoney, kitchenMenuDate } from "@/lib/customer-kitchen-types";

type MenuPreview = {
  name: string; price: number; deliveryContribution?:number; tier: string; description?: string | null;
  category: string; servings: number; serviceDate: string; deliveryTime: string;
  mealPeriod?: string; oneTimeOnly?: boolean;
};

export function CustomerMealCard({meal,locale,sample=false,inCart=false,unavailable=false,compactHome=false,children,detail}:{meal:MenuPreview;locale:string;sample?:boolean;inCart?:boolean;unavailable?:boolean;compactHome?:boolean;children?:ReactNode;detail?:ReactNode}) {
  const soldOut=!sample&&meal.servings<1;
  return <article className={"paustik-menu-card compact-dish"+(detail?" pk-tappable-meal":"")+(soldOut?" paustik-menu-sold-out":"")+(unavailable?" paustik-menu-outside":"")+(inCart?" paustik-menu-in-cart":"")}>
    <div className="paustik-menu-card-photo">
      <MealCatalogPhoto tier={meal.tier} name={meal.name} mealPeriod={meal.mealPeriod} category={meal.category}/>
      {unavailable&&!soldOut&&<span className="paustik-menu-unavailable"><UiText text="Delivery unavailable"/></span>}
      {soldOut&&<span className="paustik-menu-unavailable"><UiText text="Sold out"/></span>}
    </div>
    <div className="paustik-menu-card-body">
      <div className="paustik-menu-card-title"><h3><UiText text={meal.name}/></h3><strong>{kitchenMoney(mealDisplaySubtotal(meal.price,meal.deliveryContribution))}</strong></div>
      <small>{kitchenMenuDate(meal.serviceDate,locale)} · {meal.deliveryTime} IST</small>
      <div className={"paustik-menu-tags"+(compactHome?" menu-compact-tags":"")}>
        <MealDietMark category={meal.category} showLabel={!compactHome}/>
        {!soldOut && <span>{sample?<UiText text="Sample availability"/>:<UiText text={compactHome?"{count} left":meal.servings===1?"{count} serving left":"{count} servings left"} values={{count:meal.servings}}/>}</span>}
      </div>
      {children&&<div className="paustik-menu-card-actions">{children}</div>}
      {detail&&<span className="pk-meal-card-hint"><UiText text="View details"/> →</span>}
    </div>
    {detail}
  </article>;
}
