import {UiText} from "./ui-language";
import {kitchenDietMarks,mealCategoryLabel} from "@/lib/customer-kitchen-types";

export function KitchenDietMarks({meals}:{meals:readonly {category?:string}[]}) {
  const {veg,nonveg}=kitchenDietMarks(meals);
  if(!veg&&!nonveg)return null;
  return <span className="pk-kitchen-diet-marks">
    {veg&&<span className="pk-kitchen-diet-mark is-veg"><span className="visually-hidden"><UiText text="Veg"/></span></span>}
    {nonveg&&<span className="pk-kitchen-diet-mark is-nonveg"><span className="visually-hidden"><UiText text="Non-veg"/></span></span>}
  </span>;
}

/** Use the same dietary symbol in the menu, plan, and detail views. */
export function MealDietMark({category,showLabel=false}:{category:string;showLabel?:boolean}){
 if(!["VEGETARIAN","VEGAN","NON_VEGETARIAN"].includes(category))return null;
 const label=mealCategoryLabel(category);
 return <span className="pk-meal-diet"><span className={"menu-diet-mark "+(category==="NON_VEGETARIAN"?"is-nonveg":"is-veg")} aria-hidden="true"/><span className={showLabel?"pk-diet-label":"visually-hidden"}><UiText text={label}/></span></span>;
}
