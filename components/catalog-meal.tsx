/* eslint-disable @next/next/no-img-element -- The reusable illustration is already a small, static AVIF. */
import {mealPhotos} from "@/lib/pilot-catalog";
import { UiText } from "@/components/ui-language";
import { MealDetails } from "@/components/meal-details";
import { kitchenMenuDate, kitchenMoney, mealCategoryLabel } from "@/lib/customer-kitchen-types";

export function MealCatalogPhoto({tier,name,mealPeriod}:{tier?:string;name?:string;mealPeriod?:string}) {
  const period = mealPeriod==="BREAKFAST" ? "Breakfast" : mealPeriod==="LUNCH" ? "Lunch" : mealPeriod==="DINNER" ? "Dinner" : null;
  const image=name?.toLowerCase().includes("sattu")
    ? "/assets/sonali-sattu-illustration-v1.webp"
    : tier && Object.hasOwn(mealPhotos,tier) ? mealPhotos[tier as keyof typeof mealPhotos] : "/assets/home-fresh.avif";
  return <div className="catalog-meal-photo">
    <img src={image} alt="" width={540} height={270} loading="lazy"/>
    {period && <b className="meal-period-badge"><UiText text={period}/></b>}
    <span><UiText text="Illustrative photo"/></span>
  </div>;
}

export function CatalogMealFacts({ meal, locale, sample }: {
  meal: {
    name?: string; tier?: string; price: number; category?: string; serviceDate: string; mealPeriod?: string; deliveryTime?: string;
    servings: number; description?: string | null; components?: string[]; ingredients?: string[]; allergens?: string[];
  };
  locale: string;
  sample: boolean;
}) {
  return <div className="catalog-detail-content">
    <MealCatalogPhoto tier={meal.tier} name={meal.name} mealPeriod={meal.mealPeriod}/>
    <div className="catalog-detail-body">
      <dl className="catalog-facts">
        <div><dt><UiText text="Price per serving"/></dt><dd>{kitchenMoney(meal.price)}</dd></div>
        <div><dt><UiText text="Delivery"/></dt><dd>{meal.mealPeriod && <><UiText text={meal.mealPeriod}/> · </>}{kitchenMenuDate(meal.serviceDate, locale)}{meal.deliveryTime && " · " + meal.deliveryTime + " IST"}</dd></div>
        {meal.category && <div><dt><UiText text="Meal preference"/></dt><dd><UiText text={mealCategoryLabel(meal.category)}/></dd></div>}
        <div><dt><UiText text="Availability"/></dt><dd><UiText text={sample ? "Sample availability" : meal.servings ? "{count} servings left" : "Sold out"} values={{count: meal.servings}}/></dd></div>
      </dl>
      {meal.description && <p>{meal.description}</p>}
      {!!meal.components?.length && <ul className="kitchen-dish-items">{meal.components.map((part, index) => <li key={index}>{part}</li>)}</ul>}
      <MealDetails meal={meal}/>
    </div>
  </div>;
}
