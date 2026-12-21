import { loadCustomerPlanRenewal } from "@/lib/customer-plan-renewal";
import { preparePlanRenewal } from "@/lib/plan-renewal";
import {UiText} from "@/components/ui-language";
import { KitchenAvatar } from "@/components/kitchen-avatar";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { loadCustomerKitchenDiscovery, sampleCustomerKitchens } from "@/lib/customer-kitchens";
import { kitchenMoney, type CustomerKitchen } from "@/lib/customer-kitchen-types";
import { CustomerDeliveryPin, FavoriteKitchenButton, WeeklyPlanPicker } from "@/components/customer-marketplace-controls";
import { KitchenMenu } from "@/components/kitchen-menu";

export const metadata = { title: "Kitchen menu & subscription" };

export default async function KitchenPage({ params, searchParams }: { params: Promise<{ kitchenId: string }>;searchParams:Promise<{q?:string|string[];mode?:string|string[];meal?:string;day?:string;renew?:string}> }) {
  const user = await requireRole("CUSTOMER");
  const { kitchenId } = await params;
  const {q, mode, meal, day, renew} = await searchParams;
  const query = typeof q === "string" ? q.slice(0,100) : "";
  const sample = kitchenId.startsWith("sample-");
  let kitchen: CustomerKitchen | undefined;
  let hasDeliveryPin = false;
  let available = true;
  if (sample) {
    kitchen = sampleCustomerKitchens().find((item) => item.id === kitchenId);
    if (!kitchen) notFound();
  } else {
    try {
      const discovery = await loadCustomerKitchenDiscovery(user.id);
      kitchen = discovery.kitchens.find((item) => item.id === kitchenId);
      hasDeliveryPin = discovery.hasDeliveryPin;
    } catch (error) {
      available = false;
      console.error("Paustik kitchen menu could not load.", error instanceof Error ? error.name : "unknown error");
    }
  }

  if (!kitchen) return <main className="dashboard-shell kitchen-detail"><Link className="kitchen-back-link" href="/customer/dashboard#customer-discover"><UiText text={"← All kitchens"}/></Link><div className="kitchen-empty"><h1><UiText text={available ? "This kitchen’s menu isn’t available" : "We couldn’t load this menu"}/></h1><p><UiText text={available ? "It may have sold out, paused orders or be outside your delivery area. Choose another kitchen to see available meals." : "Please try again in a moment."}/></p><Link className="button" href="/customer/dashboard#customer-discover"><UiText text={"Explore kitchens"}/></Link></div></main>;

  const reserveMeals=kitchen.meals.filter(m=>m.oneTimeOnly&&m.servings>0);
  const showReserve=sample||reserveMeals.length>0;
  const subscription=sample?mode==="subscription":mode!=="once"||!showReserve;
  const planMenus = kitchen.meals.filter(meal => !meal.oneTimeOnly).map(meal => ({
    ...meal, mealId: meal.id, menuId: meal.menuId ?? meal.id,
  }));
  const renewalRequested = !sample && subscription && typeof renew === "string";
  const preferences = renewalRequested ? await loadCustomerPlanRenewal(user.id, kitchen.id, renew).catch(() => null) : null;
  const renewal = preferences ? preparePlanRenewal(planMenus, preferences) : null;
  const days = new Set(kitchen.meals.map((meal) => meal.serviceDate)).size;
  return <main className="dashboard-shell kitchen-detail">
    <Link className="kitchen-back-link" href="/customer/dashboard#customer-discover"><UiText text={"← All kitchens"}/></Link>
    {sample && <div className="kitchen-sample-notice"><strong><UiText text={"Sample kitchen preview"}/></strong><span><UiText text={"This menu, rating and availability are for demonstration. You can explore a subscription price, but no order or payment will be created."}/></span></div>}
    <header className="kitchen-detail-header">
      <KitchenAvatar name={kitchen.motherName} image={kitchen.profileImage} kind={kitchen.imageKind}/>
      <div><span className="eyebrow"><UiText text={sample ? "Meet a sample mother" : "From a mother-led kitchen"}/></span><h1>{kitchen.name}</h1><p><UiText text={"Prepared by"}/>{" "}{kitchen.motherName} · {kitchen.locality}, {kitchen.city}</p><p>{kitchen.cuisine}</p>{!sample && <p><Link className="text-link" href={"/customer/marketplace?kitchen=" + kitchen.id + "#product-catalog"}><UiText text="Shop this kitchen’s homemade products"/> →</Link></p>}<div className="kitchen-detail-facts"><span><UiText text={kitchen.rating > 0 ? `★ ${kitchen.rating.toFixed(1)}${sample ? " sample rating" : ""}` : "New kitchen"}/></span><span><UiText text={"From"}/>{" "}{kitchenMoney(Math.min(...kitchen.meals.map((meal) => meal.price)))}{" "}<UiText text={"/ meal"}/></span><span>{days}{" "}<UiText text={"menu days"}/></span>{kitchen.distanceKm !== undefined && <span>{"~" + kitchen.distanceKm}{" "}<UiText text={"km away"}/></span>}</div></div>
      {!sample && <div className="kitchen-detail-actions"><FavoriteKitchenButton kitchenId={kitchen.id} initiallySaved={Boolean(kitchen.isFavorite)} /></div>}
    </header>
    {subscription && !sample && <CustomerDeliveryPin initialPinned={hasDeliveryPin} />}
    <div className="kitchen-delivery-strip">{subscription&&<span><strong><UiText text={"Neighbourhood delivery"}/></strong><UiText text={sample ? "Delivery eligibility is confirmed for real kitchens using your saved pin." : hasDeliveryPin ? kitchen.canDeliver===false ? "Your saved pin is outside the 25 km delivery area. You can browse; update your location before booking." : `This kitchen serves your pin within its ${kitchen.marketplaceRadiusKm} km area.` : "Add your delivery pin to confirm this kitchen can reach you."}/></span>}<span><strong><UiText text={"Clear daily pricing"}/></strong><UiText text={"Meal price + distance-based delivery, shown before booking"}/></span></div>
    <nav className="kitchen-order-modes" aria-label="Order type">
      {showReserve&&<Link className={subscription ? "button button-secondary" : "button"} aria-current={subscription ? undefined : "page"} href={`/customer/kitchens/${encodeURIComponent(kitchen.id)}?mode=once#kitchen-menu`}><UiText text="One-time meals"/></Link>}
      <Link className={subscription ? "button" : "button button-secondary"} aria-current={subscription ? "page" : undefined} href={`/customer/kitchens/${encodeURIComponent(kitchen.id)}?mode=subscription#kitchen-subscription`}><UiText text="Meal subscriptions"/></Link>
    </nav>
    {subscription ? <>
    <section className="kitchen-subscription-section" id="kitchen-subscription" aria-labelledby="kitchen-subscription-title">
      <div className="kitchen-section-heading"><div><span className="eyebrow"><UiText text={"Make it your everyday kitchen"}/></span><h2 id="kitchen-subscription-title"><UiText text={"Build your subscription"}/></h2><p><UiText text={"Choose 3–7 days from this mother’s available menu. Your meals, your days, one kitchen."}/></p></div><span className="kitchen-minimum-tag"><UiText text={"3 days minimum"}/></span></div>
      <WeeklyPlanPicker key={kitchen.id+":"+(renewalRequested?renew:"new")} kitchenName={kitchen.name} preview={sample} canReserve={hasDeliveryPin&&kitchen.canDeliver!==false} menus={planMenus} renewalRequested={renewalRequested} renewal={renewal}/>
    </section>
    <aside className="kitchen-policy"><h2><UiText text={"Good to know before you reserve"}/></h2><div><p><strong><UiText text={"A flexible week"}/></strong><UiText text={"Subscriptions cover your selected 3–7 days in one week. Renew manually when you are ready."}/></p><p><strong><UiText text={"Need to skip a day?"}/></strong><UiText text={"Skip before the deadline shown in Orders. Refunds return to the original payment sources, less the ₹5 cancellation fee."}/></p><p><strong><UiText text={"Pilot payments"}/></strong><UiText text={"Wallet credit is used first. Any remaining amount appears in checkout."}/></p></div><Link className="text-link" href="/help#customer-workspace"><UiText text={"Need help with your subscription? →"}/></Link></aside>
    </> : <KitchenMenu cartKey={JSON.stringify(["paustik-cart",user.id,kitchen.id])} hasPin={hasDeliveryPin} key={kitchen.id+query+(meal??"")+(day??"")} initialQuery={query} initialMenuId={typeof meal==="string"?meal:undefined} initialDay={typeof day==="string"?day:undefined} meals={sample?kitchen.meals:reserveMeals} sample={sample} canOrder={hasDeliveryPin&&kitchen.canDeliver!==false} />}
  </main>;
}
