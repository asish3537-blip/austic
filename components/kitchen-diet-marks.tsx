import {UiText} from "./ui-language";
import {kitchenDietMarks} from "@/lib/customer-kitchen-types";

export function KitchenDietMarks({meals}:{meals:readonly {category?:string}[]}) {
  const {veg,nonveg}=kitchenDietMarks(meals);
  if(!veg&&!nonveg)return null;
  return <span className="pk-kitchen-diet-marks">
    {veg&&<span className="pk-kitchen-diet-mark is-veg"><span className="visually-hidden"><UiText text="Veg"/></span></span>}
    {nonveg&&<span className="pk-kitchen-diet-mark is-nonveg"><span className="visually-hidden"><UiText text="Non-veg"/></span></span>}
  </span>;
}
