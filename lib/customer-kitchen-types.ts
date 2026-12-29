export type KitchenMeal = {
  oneTimeOnly?: boolean;
  id: string;
  menuId?: string;
  mealPeriod?:string;
  name: string;
  description?: string | null;
  category: string;
  tier: string;
  components: string[];
  ingredients?: string[];
  allergens?: string[];
  price: number;
  deliveryEstimate?: number;
  deliveryContribution?: number;
  serviceDate: string;
  deliveryTime: string;
  servings: number;
};

export type CustomerKitchen = {
  joinedAt?: number;
  id: string;
  name: string;
  motherName: string;
  profileImage?: string;
  imageKind?: "photo" | "logo";
  locality: string;
  city: string;
  cuisine: string;
  rating: number;
  distanceKm?: number;
  marketplaceRadiusKm?: number;
  canDeliver?:boolean;
  postcodeEligible?:boolean;
  isFavorite?: boolean;
  meals: KitchenMeal[];
};

export function kitchenMoney(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 }).format(value);
}

export function kitchenMenuDate(day: string, locale="en-IN") {
  if(locale.startsWith("or")){
    const d=new Date(day+"T00:00:00Z");
    const days="ରବି ସୋମ ମଙ୍ଗଳ ବୁଧ ଗୁରୁ ଶୁକ୍ର ଶନି".split(" ");
    const months="ଜାନୁଆରୀ ଫେବୃଆରୀ ମାର୍ଚ୍ଚ ଏପ୍ରିଲ ମେ ଜୁନ ଜୁଲାଇ ଅଗଷ୍ଟ ସେପ୍ଟେମ୍ବର ଅକ୍ଟୋବର ନଭେମ୍ବର ଡିସେମ୍ବର".split(" ");
    return days[d.getUTCDay()]+"ବାର, "+d.getUTCDate()+" "+months[d.getUTCMonth()];
  }
  return new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(day + "T00:00:00.000Z"));
}

export function mealCategoryLabel(category: string) {
  return category === "VEGAN" ? "Vegan" : category === "VEGETARIAN" ? "Vegetarian" : "Non-vegetarian";
}

/** Diets actually represented by the kitchen's published catalog. Not the current filter. */
export function kitchenDietMarks(meals:readonly {category?:string}[]) {
  return {
    veg:meals.some(m=>m.category==="VEGETARIAN"||m.category==="VEGAN"),
    nonveg:meals.some(m=>m.category==="NON_VEGETARIAN"),
  };
}
