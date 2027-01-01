/* eslint-disable @next/next/no-img-element -- The reusable illustration is already a small, static AVIF. */
import {MealDietMark} from "./kitchen-diet-marks";
import {MenuPhotoMark} from "./menu-photo-mark";
import {mealDisplaySubtotal} from "@/lib/meal-delivery-display";
import {mealIllustration} from "@/lib/meal-illustration";
import { UiText } from "@/components/ui-language";
import { DishFoodStory } from "./customer-update-strip";
import { MealDetails } from "@/components/meal-details";
import { kitchenMenuDate, kitchenMoney } from "@/lib/customer-kitchen-types";

export function MealCatalogPhoto({tier,name,mealPeriod,category}:{tier?:string;name?:string;mealPeriod?:string;category?:string}) {
  const period = mealPeriod==="BREAKFAST" ? "Breakfast" : mealPeriod==="LUNCH" ? "Lunch" : mealPeriod==="DINNER" ? "Dinner" : null;
  const image=mealIllustration({tier,name,category});
  return <div className="catalog-meal-photo">
    <img src={image} alt="" width={540} height={270} loading="lazy"/>
    {period && <b className="meal-period-badge"><UiText text={period}/></b>}
    <MenuPhotoMark/>
  </div>;
}

export function CatalogMealFacts({ meal, locale, sample }: {
  meal: {
    name?: string; tier?: string; price: number; deliveryContribution?:number; category?: string; serviceDate: string; mealPeriod?: string; deliveryTime?: string;
    servings: number; description?: string | null; components?: string[]; ingredients?: string[]; allergens?: string[];
  };
  locale: string;
  sample: boolean;
}) {
  return <div className="catalog-detail-content">
    <MealCatalogPhoto tier={meal.tier} name={meal.name} mealPeriod={meal.mealPeriod} category={meal.category}/>
    <div className="catalog-detail-body">
      <dl className="catalog-facts">
        <div><dt><UiText text="Price"/></dt><dd>{kitchenMoney(mealDisplaySubtotal(meal.price,meal.deliveryContribution))}</dd></div>
        <div><dt><UiText text="Delivery"/></dt><dd>{meal.mealPeriod && <><UiText text={meal.mealPeriod}/> · </>}{kitchenMenuDate(meal.serviceDate, locale)}{meal.deliveryTime && " · " + meal.deliveryTime + " IST"}</dd></div>
        {meal.category && <div><dt><UiText text="Meal preference"/></dt><dd><MealDietMark category={meal.category} showLabel/></dd></div>}
        <div><dt><UiText text="Availability"/></dt><dd><UiText text={sample ? "Sample availability" : meal.servings ? (meal.servings===1?"{count} serving left":"{count} servings left") : "Sold out"} values={{count: meal.servings}}/></dd></div>
      </dl>
      {meal.description && <p>{meal.description}</p>}
      {!!meal.components?.length && <ul className="kitchen-dish-items">{meal.components.map((part, index) => <li key={index}>{part}</li>)}</ul>}
      <MealDetails meal={meal}/>
      <DishFoodStory name={meal.name}/>
    </div>
  </div>;
}
