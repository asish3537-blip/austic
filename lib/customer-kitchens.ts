import {visibleOnMenuDay} from "./customer-menu-home";
import {savedAddressOrder} from "@/lib/saved-address-identity";
import {foodOnlyPrice} from "@/lib/menu-price";
import {configuredKitchenFee} from "@/lib/kitchen-delivery-policy";
import {mealCustomerFarePaise} from "@/lib/delivery-fares";
import {splitDeliveryDisplay} from "@/lib/meal-delivery-display";
import { approximateDistanceKm } from "@/lib/location-privacy";
import { weeklyMealSchedule, weeklyPaymentExpired } from "@/lib/weekly-meal-schedule";
import { isPracticeDeliveryAddress } from "@/lib/practice-delivery-address";
import {componentsAllowed,slotAllowed,indiaDate} from "@/lib/service-windows";
import { readKitchenBranding } from "@/lib/kitchen-branding";
import "server-only";
import { isLocalAuthMode } from "@/lib/local-auth-mode";
import { prisma } from "@/lib/prisma";
import { linkedOrderParties } from "@/lib/workspace-order-eligibility";
import { CUSTOMER_DELIVERY_RADIUS_METERS, mealDeliveryInstant, mealPriceAllowed } from "@/lib/marketplace-rules";
import { customerDeliveryBounds, customerDeliveryDistance, withinCustomerDeliveryArea } from "@/lib/customer-service-area";
import { customerDiscoveryLocation, catalogueDeliveryEligibility, type DiscoveryLocation } from "@/lib/customer-discovery-location";
import type { CustomerKitchen } from "@/lib/customer-kitchen-types";

const sampleKitchenSeeds = [
  { id: "sample-ananya", name: "Ananya’s Home Kitchen", motherName: "Ananya", locality: "Patia", city: "Bhubaneswar", cuisine: "Odia · Home-style", rating: 4.9,
    meals: [{ id: "dalma", name: "Dalma comfort meal", category: "VEGETARIAN", tier: "BASE", components: ["Rice", "Dalma", "Seasonal greens"], price: 69 }, { id: "egg", name: "Egg curry lunch", category: "NON_VEGETARIAN", tier: "EGG", components: ["Rice", "Egg curry", "Seasonal vegetables"], price: 79 }] },
  { id: "sample-sabita", name: "Sabita’s Rasoi", motherName: "Sabita", locality: "Sailashree Vihar", city: "Bhubaneswar", cuisine: "Odia · Comfort meals", rating: 4.8,
    meals: [{ id: "cheese", name: "Seasonal cheese meal", category: "VEGETARIAN", tier: "CHEESE", components: ["Rice", "Cheese curry", "Seasonal vegetables"], price: 89 }, { id: "chicken", name: "Chicken curry lunch", category: "NON_VEGETARIAN", tier: "CHICKEN", components: ["Rice", "Chicken curry", "Seasonal vegetables"], price: 99 }] },
  { id: "sample-meera", name: "Meera’s Neighbourhood Kitchen", motherName: "Meera", locality: "Chandrasekharpur", city: "Bhubaneswar", cuisine: "North Indian · Home-style", rating: 4.7,
    meals: [{ id: "paneer", name: "Cheese meal box", category: "VEGETARIAN", tier: "CHEESE", components: ["Rice", "Cheese curry", "Salad"], price: 89 }, { id: "egg", name: "Egg curry meal box", category: "NON_VEGETARIAN", tier: "EGG", components: ["Rice", "Egg curry", "Seasonal vegetables"], price: 79 }] },
];

const sampleMealPeriods = [
  { id: "breakfast", name: "Vegetable poha", category: "VEGETARIAN", tier: "BASE", components: ["Flattened rice", "Seasonal vegetables", "Lemon"], price: 69, mealPeriod: "BREAKFAST", deliveryTime: "08:30" },
  { id: "dinner", name: "Roti and seasonal sabzi", category: "VEGETARIAN", tier: "BASE", components: ["Whole wheat roti", "Seasonal vegetables", "Dal"], price: 79, mealPeriod: "DINNER", deliveryTime: "19:00" },
] as const;

export function sampleCustomerKitchens(now = new Date()): CustomerKitchen[] {
  // Relative dates keep the explicitly labelled preview useful without creating live stock.
  const indiaDay = new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
  return sampleKitchenSeeds.map((kitchen) => ({
    ...kitchen,
    meals: Array.from({ length: 7 }, (_, index) => {
      const day = new Date(indiaDay + "T00:00:00.000Z");
      day.setUTCDate(day.getUTCDate() + index + 1);
      const lunch = kitchen.meals.map((meal) => ({ ...meal, mealPeriod: "LUNCH" as const, deliveryTime: "12:30" }));
      const otherPeriods = sampleMealPeriods.map((meal) => ({ ...meal, components: [...meal.components] }));
      return [otherPeriods[0], ...lunch, otherPeriods[1]].map((meal) => ({
        ...meal, id: `${kitchen.id}-${meal.id}-${index}`, serviceDate: day.toISOString().slice(0, 10), servings: 8,
      }));
    }).flat(),
  }));
}

export async function loadCustomerKitchenDiscovery(customerId: string, browseOutsideCity = false, requestedKitchenId?:string) {
  if (isLocalAuthMode()) return { kitchens: [] as CustomerKitchen[], hasDeliveryPin: false, deliveryArea: "", deliveryLabel: "", deliveryCity: "", cityHasKitchens: null, areaOperational: null, postalCode: "", available: true };

  const [address, favorites, linkedParties] = await Promise.all([
    prisma.address.findFirst({ where: { userId: customerId }, orderBy: savedAddressOrder, select: { label: true, locality: true, city: true, pinCode: true, latitude: true, longitude: true } }),
    prisma.favoriteKitchen.findMany({ where: { customerId }, select: { kitchenId: true } }),
    linkedOrderParties(customerId),
  ]);
  const savedAddress = address && isPracticeDeliveryAddress(address) ? null : address;
  const location = await customerDiscoveryLocation(savedAddress);
  const customerPin = location?.point;
  const favoriteIds = new Set(favorites.map((favorite) => favorite.kitchenId));
  const kitchens = await publishedKitchens(savedAddress?.city, location, favoriteIds, undefined, undefined, linkedParties.mothers);
  const deliveryCity = savedAddress?.city.trim() ?? "";
  // Coverage is independent of menu stock. Do not confuse a temporarily empty
  // catalogue with a postcode or delivery pin outside the serviced area.
  const activeKitchens = customerPin && !kitchens.some(k => k.canDeliver || k.postcodeEligible)
    ? await prisma.kitchen.findMany({
        where: { AND:[customerDeliveryBounds(customerPin)], motherId:{notIn:linkedParties.mothers}, verificationStatus: "APPROVED", isAcceptingOrders: true, latitude: { not: null }, longitude: { not: null }, mother: { user: { status: "ACTIVE" } } },
        select: { latitude: true, longitude: true },
      })
    : [];
  const cityHasKitchens = kitchens.length > 0 ? true : customerPin ? activeKitchens.some(k => withinCustomerDeliveryArea(customerPin, k)) : null;
  const areaOperational = customerPin ? kitchens.some(k => k.canDeliver || k.postcodeEligible) || activeKitchens.some(k => withinCustomerDeliveryArea(customerPin, k)) : null;
  // Keep coverage based on local kitchens only. The fallback is a strictly browse-only catalogue.
  const localIds=new Set(kitchens.map(k=>k.id));
  const browse = browseOutsideCity && (deliveryCity || customerPin) && (!kitchens.some(k=>k.canDeliver||k.postcodeEligible) || (requestedKitchenId&&!localIds.has(requestedKitchenId)))
    ? (await publishedKitchens(undefined,undefined,favoriteIds,requestedKitchenId,12,linkedParties.mothers)).filter(k=>!localIds.has(k.id)).map(k=>({...k,canDeliver:false,postcodeEligible:false,distanceKm:undefined}))
    : [];
  return { kitchens:[...kitchens,...browse], hasDeliveryPin: location?.basis==="saved_pin", deliveryLabel: savedAddress?.label.trim() ?? "", deliveryArea: savedAddress ? [savedAddress.locality, savedAddress.city].filter(Boolean).join(", ") : "", deliveryCity, postalCode: savedAddress?.pinCode ?? "", cityHasKitchens, areaOperational, available: true };
}

async function publishedKitchens(city: string | null | undefined, location?: DiscoveryLocation | null, favoriteIds = new Set<string>(), requestedKitchenId?:string, limit?:number, excludedMotherIds:string[] = []) {
  const customerPin = location?.point;
  const now = new Date();
  const menuDay = indiaDate(now);
  const today = new Date(menuDay+"T00:00:00.000Z");
  const weekEnd = new Date(now.getTime() + 7 * 24 * 60 * 60_000);
  const menuWhere = { isAvailable: true, serviceDate: { gte: today, lte: weekEnd }, cycle: { status: "PUBLISHED" as const }, meal: { isAvailable: true } };
  const rows = await prisma.kitchen.findMany({
    where: {
      motherId: {notIn:excludedMotherIds}, verificationStatus: "APPROVED", isAcceptingOrders: true, mother: { user: { status: "ACTIVE" } },
      ...(requestedKitchenId?{id:requestedKitchenId}:{}),
      // Include nearby kitchens across city/postcode boundaries; preserve city browsing.
      ...(customerPin ? { OR: [customerDeliveryBounds(customerPin), ...(city ? [{city:{contains:city.trim(),mode:"insensitive" as const}}] : [])] } : city ? { city: { contains: city.trim(), mode: "insensitive" as const } } : {}),
      latitude: { not: null }, longitude: { not: null }, menus: { some: menuWhere },
    },
    orderBy: [{ mother: { rating: "desc" } }, { name: "asc" }],
    ...(limit?{take:limit}:{}),
    select: {
      id: true, createdAt: true, name: true, locality: true, city: true, cuisine: true, weeklyCookingLeadMinutes: true, operatingHours: true, latitude: true, longitude: true, marketplaceRadiusMeters: true, deliveryFeePaise:true, deliveryPerKmPaise:true,
      mother: { select: { rating: true, user: { select: { name: true } } } },
      menus: { where: menuWhere, orderBy: [{ serviceDate: "asc" }, { meal: { name: "asc" } }], select: { id: true, serviceDate: true,mealPeriod:true, deliveryTime: true, stockCount: true, releasedSingleServings: true, meal: { select: { id: true, name: true, description: true, oneTimeOnly: true, category: true, tier: true, components: true, ingredients: true, allergens: true, price: true, kitchenNet:true } } } },
    },
  });

  const kitchens: CustomerKitchen[] = rows.filter(k=>(customerPin && withinCustomerDeliveryArea(customerPin,k)) || (!city || k.city.trim().toLowerCase()===city.trim().toLowerCase())).map((kitchen) => ({
    joinedAt:kitchen.createdAt.getTime()>now.getTime()-30*86400000?kitchen.createdAt.getTime():undefined, id: kitchen.id, name: kitchen.name, motherName: kitchen.mother.user.name, locality: kitchen.locality, city: kitchen.city,
    profileImage: readKitchenBranding(kitchen.operatingHours)?.image, imageKind: readKitchenBranding(kitchen.operatingHours)?.kind,
    cuisine: kitchen.cuisine, rating: Number(kitchen.mother.rating), isFavorite: favoriteIds.has(kitchen.id),
    marketplaceRadiusKm: CUSTOMER_DELIVERY_RADIUS_METERS / 1000,
    ...catalogueDeliveryEligibility(location??null,kitchen),
    distanceKm: customerPin && customerDeliveryDistance(customerPin,kitchen) !== null ? approximateDistanceKm(customerDeliveryDistance(customerPin,kitchen)! / 1000) : undefined,
    meals: kitchen.menus.filter((menu) => {
      const delivery = mealDeliveryInstant(menu.serviceDate, menu.deliveryTime);
      return (menu.meal.oneTimeOnly || componentsAllowed(menu.mealPeriod,menu.meal.components)) && slotAllowed(menu.mealPeriod,menu.deliveryTime) && (menu.meal.oneTimeOnly || mealPriceAllowed(menu.meal.tier, Number(menu.meal.price),menu.mealPeriod,menu.meal.kitchenNet==null?null:Number(menu.meal.kitchenNet))) && delivery.getTime()>=now.getTime()+30*60000 && delivery <= weekEnd;
    }).flatMap((menu) => { const distance=customerPin&&location?.basis==="saved_pin"&&catalogueDeliveryEligibility(location,kitchen).canDeliver?customerDeliveryDistance(customerPin,kitchen):null;
      let deliveryEstimate:number|undefined;
      if(distance!=null){try{deliveryEstimate=mealCustomerFarePaise(distance,configuredKitchenFee(kitchen,distance/1000))/100}catch{/* Invalid fee configuration: quote must revalidate; do not publish an estimate. */}}
      const deliveryContribution=deliveryEstimate===undefined?undefined:splitDeliveryDisplay(deliveryEstimate).included;
      const meal = { deliveryEstimate, deliveryContribution, oneTimeOnly:menu.meal.oneTimeOnly, id: menu.meal.id, menuId: menu.id,mealPeriod:menu.mealPeriod, name: menu.meal.name, description:menu.meal.description, category: menu.meal.category, tier: menu.meal.tier, components: menu.meal.components, ingredients: menu.meal.ingredients, allergens: menu.meal.allergens, price: foodOnlyPrice(menu.meal), serviceDate: menu.serviceDate.toISOString().slice(0, 10), deliveryTime: menu.deliveryTime, servings: menu.stockCount };
      const paymentDueAt = weeklyMealSchedule(mealDeliveryInstant(menu.serviceDate, menu.deliveryTime), kitchen.weeklyCookingLeadMinutes).paymentDueAt;
      return [
        ...((menu.meal.oneTimeOnly || !weeklyPaymentExpired(paymentDueAt, now)) ? [meal] : []),
        ...(!menu.meal.oneTimeOnly && menu.releasedSingleServings > 0 ? [{...meal, id:menu.id, oneTimeOnly:true, servings:menu.releasedSingleServings}] : []),
      ];
    }).filter(meal=>visibleOnMenuDay(meal,menuDay)),
  })).filter((kitchen) => kitchen.meals.length > 0)
    .sort((a, b) => Number(Boolean(b.isFavorite)) - Number(Boolean(a.isFavorite)) || (a.distanceKm !== undefined && b.distanceKm !== undefined ? a.distanceKm - b.distanceKm : b.rating - a.rating));

  return kitchens;
}
export async function loadKitchenDirectory(city: string) {
  const rows = await publishedKitchens(city);
  return rows.map(({ id, name, locality, city, cuisine, meals, rating, profileImage, imageKind }) => ({
    id, name, locality, city, cuisine, rating, profileImage, imageKind,
    meals: meals.map(({ name, menuId, oneTimeOnly, description, category, tier, servings, components, ingredients, allergens, price, serviceDate, deliveryTime }) => ({ name, menuId, oneTimeOnly, description, category, tier, servings, ingredients, allergens, components:components.length?components:description?[description]:[], price, serviceDate, deliveryTime })),
  }));
}
