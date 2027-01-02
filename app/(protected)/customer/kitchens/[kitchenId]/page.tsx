import {MenuDayRefresh} from "@/components/menu-day-refresh";
import {indiaDate} from "@/lib/service-windows";
import {OrderChoice} from "@/components/order-choice";
import "@/components/order-choice.css";
import { loadCustomerPlanRenewal } from "@/lib/customer-plan-renewal";
import { preparePlanRenewal } from "@/lib/plan-renewal";
import {UiText} from "@/components/ui-language";
import { KitchenDietMarks } from "@/components/kitchen-diet-marks";
import { KitchenAvatar } from "@/components/kitchen-avatar";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { loadCustomerKitchenDiscovery, sampleCustomerKitchens } from "@/lib/customer-kitchens";
import { kitchenMoney, type CustomerKitchen } from "@/lib/customer-kitchen-types";
import { CustomerDeliveryPin, FavoriteKitchenButton, WeeklyPlanPicker } from "@/components/customer-marketplace-controls";
import {canBrowseOrder} from "@/lib/customer-menu-home";
import { KitchenMenu } from "@/components/kitchen-menu";

export const metadata = { title: "Kitchen menu & subscription" };

export default async function KitchenPage({ params, searchParams }: { params: Promise<{ kitchenId: string }>;searchParams:Promise<{q?:string|string[];mode?:string|string[];meal?:string;day?:string;renew?:string;draftPeriod?:string}> }) {
  const user = await requireRole("CUSTOMER");
  const { kitchenId } = await params;
  const {q, mode, meal, day, renew, draftPeriod} = await searchParams;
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
      const discovery = await loadCustomerKitchenDiscovery(user.id,true,/^[0-9a-f-]{36}$/i.test(kitchenId)?kitchenId:undefined);
      kitchen = discovery.kitchens.find((item) => item.id === kitchenId);
      hasDeliveryPin = discovery.hasDeliveryPin;
    } catch (error) {
      available = false;
      console.error("Paustik kitchen menu could not load.", error instanceof Error ? error.name : "unknown error");
    }
  }

  if (!kitchen) return <main className="dashboard-shell kitchen-detail"><Link className="kitchen-back-link" href="/customer/dashboard#customer-discover"><UiText text={"← All kitchens"}/></Link><div className="kitchen-empty"><h1><UiText text={available ? "This kitchen’s menu isn’t available" : "We couldn’t load this menu"}/></h1><p><UiText text={available ? "It may have sold out, paused orders or be outside your delivery area. Choose another kitchen to see available meals." : "Please try again in a moment."}/></p><Link className="button" href="/customer/dashboard#customer-discover"><UiText text={"Explore kitchens"}/></Link></div></main>;

  const canBrowse = canBrowseOrder(kitchen,hasDeliveryPin);
  const reserveMeals=kitchen.meals.filter(m=>m.oneTimeOnly);
  const showReserve=sample||reserveMeals.length>0;
  const subscription=mode==="subscription"||Boolean(renew)||(mode!=="once"&&!showReserve);
  const planMenus = kitchen.meals.filter(meal => !meal.oneTimeOnly).map(meal => ({
    ...meal, mealId: meal.id, menuId: meal.menuId ?? meal.id,
  }));
  const renewalRequested = !sample && subscription && typeof renew === "string";
  const preferences = renewalRequested ? await loadCustomerPlanRenewal(user.id, kitchen.id, renew).catch(() => null) : null;
  const renewal = preferences ? preparePlanRenewal(planMenus, preferences) : null;
  const days = new Set(kitchen.meals.filter(meal=>meal.servings>0).map((meal) => meal.serviceDate)).size;
  return <main className="dashboard-shell kitchen-detail pk-order-journey">
    <MenuDayRefresh day={indiaDate()}/>
    <Link className="kitchen-back-link" href="/customer/dashboard#customer-discover"><UiText text={"← All kitchens"}/></Link>
    {sample && <div className="kitchen-sample-notice"><strong><UiText text={"Sample kitchen preview"}/></strong><span><UiText text={"This menu, rating and availability are for demonstration. You can explore a subscription price, but no order or payment will be created."}/></span></div>}
    <header className="pk-menu-name">
      <KitchenAvatar name={kitchen.name} image={kitchen.profileImage} kind={kitchen.imageKind}/>
      <h1>{kitchen.name}</h1>
      <span className="pk-kitchen-header-badges">{kitchen.rating>0&&<span className="pk-nearby-rating">★ {kitchen.rating.toFixed(1)}</span>}<KitchenDietMarks meals={kitchen.meals}/></span>
      {!sample&&<FavoriteKitchenButton kitchenId={kitchen.id} initiallySaved={Boolean(kitchen.isFavorite)} compact/>}
    </header>
    {!sample&&(!hasDeliveryPin||kitchen.canDeliver!==true)&&<aside className="menu-first-location menu-location-warn"><strong><UiText text={hasDeliveryPin?"Outside delivery range":canBrowse?"Kitchens near your postcode":"Check postcode & location"}/></strong><p><UiText text={canBrowse&&!hasDeliveryPin?"Confirm your map pin before placing an order.":"You can still explore menus and prices."}/></p><Link href="/account/settings#delivery-address"><UiText text="Update delivery location"/> →</Link></aside>}
    <nav id={subscription?"kitchen-subscription":"kitchen-menu"} className="kitchen-order-modes pk-mode-tabs">
      <Link className="pk-buy" aria-current={subscription?undefined:"page"} href={`/customer/kitchens/${encodeURIComponent(kitchen.id)}?mode=once#kitchen-menu`}><OrderChoice menu/></Link>
      <Link className="pk-plan-choice" aria-current={subscription?"page":undefined} href={`/customer/kitchens/${encodeURIComponent(kitchen.id)}?mode=subscription#kitchen-subscription`}><OrderChoice menu plan/></Link>
    </nav>
    {subscription ? <>
    <section className="kitchen-subscription-section" aria-labelledby="kitchen-subscription-title">
      <h2 className="visually-hidden" id="kitchen-subscription-title"><UiText text="Weekly plans"/></h2>
      <WeeklyPlanPicker key={kitchen.id+":"+(renewalRequested?renew:"new")+":"+(draftPeriod??"")} kitchenName={kitchen.name} kitchenId={sample?undefined:kitchen.id} draftPeriod={draftPeriod} renewalId={renewalRequested&&typeof renew==="string"&&/^[0-9a-f-]{36}$/i.test(renew)?renew:undefined} preview={sample} canReserve={hasDeliveryPin&&kitchen.canDeliver===true} menus={planMenus} renewalRequested={renewalRequested} renewal={renewal}/>
    </section>

    </> : !showReserve?<p role="status"><UiText text="No single meals available today"/></p>:<KitchenMenu kitchenId={kitchen.id} kitchenName={kitchen.name} key={kitchen.id+query+(meal??"")+(day??"")} initialQuery={query} initialMenuId={typeof meal==="string"?meal:undefined} initialDay={typeof day==="string"?day:undefined} meals={sample?kitchen.meals:reserveMeals} sample={sample} canOrder={canBrowse} canRequestBulk={hasDeliveryPin&&kitchen.canDeliver===true} />}
    {!sample&&<Link className="text-link" href={"/customer/marketplace?kitchen="+encodeURIComponent(kitchen.id)}><UiText text="Paustik Pantry"/> →</Link>}
    {subscription && !sample && <CustomerDeliveryPin initialPinned={hasDeliveryPin} />}
    <div className="kitchen-delivery-strip"><span><strong><UiText text={"Neighbourhood delivery"}/></strong><UiText text={sample ? "Delivery eligibility is confirmed for real kitchens using your saved pin." : hasDeliveryPin ? kitchen.canDeliver===false ? "Your saved pin is outside the 25 km delivery area. You can browse; update your location before booking." : `This kitchen serves your pin within its ${kitchen.marketplaceRadiusKm} km area.` : "Add your delivery pin to confirm this kitchen can reach you."}/></span><span><strong><UiText text={"Clear daily pricing"}/></strong><UiText text={"Meal price + distance-based delivery, shown before booking"}/></span></div>
    <div className="pk-info"><details><summary><UiText text="View details"/></summary><p><UiText text={"Prepared by"}/>{" "}{kitchen.motherName} · {kitchen.locality}, {kitchen.city}</p><p>{kitchen.cuisine}</p><div className="kitchen-detail-facts"><span><UiText text={kitchen.rating > 0 ? `★ ${kitchen.rating.toFixed(1)}${sample ? " sample rating" : ""}` : "New kitchen"}/></span>{kitchen.meals.length>0&&<span><UiText text={"From"}/>{" "}{kitchenMoney(Math.min(...kitchen.meals.map((meal) => meal.price)))}{" "}<UiText text={"/ meal"}/></span>}<span>{days}{" "}<UiText text={"menu days"}/></span>{kitchen.distanceKm !== undefined && <span>{"~" + kitchen.distanceKm}{" "}<UiText text={"km away"}/></span>}</div></details></div>
    {subscription&&<aside className="kitchen-policy"><h2><UiText text={"Good to know before you reserve"}/></h2><div><p><strong><UiText text={"A flexible week"}/></strong><UiText text={"Subscriptions cover your selected 3–7 days in one week. Renew manually when you are ready."}/></p><p><strong><UiText text={"Need to skip a day?"}/></strong><UiText text={"Skip before the deadline shown in Orders. Eligible refunds return to the original payment method, less the ₹5 cancellation fee."}/></p><p><strong><UiText text={"Payment"}/> </strong><UiText text={"Reserved meals are delivered only after payment. Pay in Orders before the deadline."}/></p></div><Link className="text-link" href="/help#customer-workspace"><UiText text={"Need help with your subscription? →"}/></Link></aside>}
  </main>;
}
