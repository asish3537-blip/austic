import rules from "./meal-illustrations.json";
import {mealPhotos} from "./pilot-catalog";

/** Generated examples, not photographs of the actual kitchen's meal. Never
 * select a meat illustration for a vegetarian/vegan listing or vice versa. */
export function namedMealIllustration({name="",tier="",category=""}:{name?:string;tier?:string;category?:string}):string|null{
  const title=name.normalize("NFKC").toLowerCase();
  const plant=category==="VEGETARIAN"||category==="VEGAN";
  const meatName=/chicken|mutton|egg|fish|prawn|seafood|non[ -]?veg|चिकन|अंडा|ମାଛ|ଚିକେନ|ଅଣ୍ଡା/i.test(title);
  const meatTier=["EGG","CHICKEN","DESI_CHICKEN","MUTTON","SEAFOOD"].includes(tier);
  const isVeg=!meatName&&!meatTier&&category!=="NON_VEGETARIAN"&&(plant||["BASE","CHEESE","MUSHROOM"].includes(tier)||/\b(?:veg|vegetarian|vegan|paneer|cheese)\b/.test(title));
  for(const rule of rules){
    if(!new RegExp(rule.pattern,"iu").test(title))continue;
    if(rule.diet==="chicken"&&(plant||["EGG","MUTTON","SEAFOOD"].includes(tier)))continue;
    if(rule.diet==="veg"&&!isVeg)continue;
    return "/assets/meal-illustrations/"+rule.file;
  }
  return null;
}
export function mealIllustration(meal:{name?:string;tier?:string;category?:string}):string{
  const named=namedMealIllustration(meal);
  if(named)return named;
  if(/\bsattu\b|सत्तू|ଛତୁଆ/i.test(meal.name??"")&&!/drink|sharbat|sherbet|shake|शरबत|ଶରବତ/i.test(meal.name??""))return "/assets/sonali-sattu-illustration-v1.webp";
  const tier=meal.tier;
  if((meal.category==="VEGETARIAN"||meal.category==="VEGAN")&&["CHICKEN","DESI_CHICKEN","MUTTON","EGG","SEAFOOD"].includes(tier??""))return mealPhotos.BASE;
  return tier&&Object.hasOwn(mealPhotos,tier)?mealPhotos[tier as keyof typeof mealPhotos]:mealPhotos.BASE;
}
