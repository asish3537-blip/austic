import type { ReactNode } from "react";
import { MealCatalogPhoto } from "./catalog-meal";
import { UiText } from "./ui-language";
import { kitchenMoney, kitchenMenuDate, mealCategoryLabel } from "@/lib/customer-kitchen-types";

type MenuPreview = {
  name: string; price: number; tier: string; description?: string | null;
  category: string; servings: number; serviceDate: string; deliveryTime: string;
  oneTimeOnly?: boolean;
};

export function CustomerMealCard({meal,locale,sample=false,inCart=false,children}:{meal:MenuPreview;locale:string;sample?:boolean;inCart?:boolean;children:ReactNode}) {
  const soldOut=!sample&&meal.servings<1;
  return <article className={"paustik-menu-card"+(soldOut?" paustik-menu-sold-out":"")+(inCart?" paustik-menu-in-cart":"")}>
    <div className="paustik-menu-card-photo">
      <MealCatalogPhoto tier={meal.tier} name={meal.name}/>
      {soldOut&&<span className="paustik-menu-unavailable"><UiText text="Sold out"/></span>}
    </div>
    <div className="paustik-menu-card-body">
      <div className="paustik-menu-card-title"><h3><UiText text={meal.name}/></h3><strong>{kitchenMoney(meal.price)}</strong></div>
      {meal.description&&<p><UiText text={meal.description}/></p>}
      <small>{kitchenMenuDate(meal.serviceDate,locale)} · {meal.deliveryTime} IST</small>
      <div className="paustik-menu-tags"><span><UiText text={mealCategoryLabel(meal.category)}/></span><span><UiText text={sample?"Sample availability":soldOut?"Sold out":"{count} servings left"} values={{count:meal.servings}}/></span></div>
      <div className="paustik-menu-card-actions">{children}</div>
    </div>
  </article>;
}
