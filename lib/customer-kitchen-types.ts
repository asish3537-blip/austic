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
  latitude?: number;
  longitude?: number;
  distanceKm?: number;
  marketplaceRadiusKm?: number;
  canDeliver?:boolean;
  isFavorite?: boolean;
  meals: KitchenMeal[];
};

export function kitchenMoney(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}

export function kitchenMenuDate(day: string, locale="en-IN") {
  return new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(day + "T00:00:00.000Z"));
}

export function mealCategoryLabel(category: string) {
  return category === "VEGAN" ? "Vegan" : category === "VEGETARIAN" ? "Vegetarian" : "Non-vegetarian";
}
