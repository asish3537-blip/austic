"use client";
import { CatalogDetail } from "@/components/catalog-detail";
import { CatalogMealFacts } from "@/components/catalog-meal";
import { CheckoutReview, useCheckoutQuote } from "@/components/checkout-review";
import { UiText, useUiLanguage } from "@/components/ui-language";
import Link from "next/link";
import { useEffect,useState } from "react";
import { useRouter } from "next/navigation";
import { kitchenMenuDate, kitchenMoney, mealCategoryLabel } from "@/lib/customer-kitchen-types";
import { groupPlanMenus, planTotals, selectedPlanMenus, togglePlanMenu, type PlanMenu } from "@/lib/customer-plan-selection";
export function WeeklyPlanPicker({ menus:allMenus, kitchenName, preview = false, canReserve = true }: { menus: PlanMenu[]; kitchenName: string; preview?: boolean; canReserve?: boolean }) {
  const { t,locale } = useUiLanguage();
  const router = useRouter();
  const [period,setPeriod]=useState(allMenus.some(m=>(m.mealPeriod??"LUNCH")==="LUNCH")?"LUNCH":allMenus[0]?.mealPeriod??"LUNCH");
  const menus=allMenus.filter(m=>(m.mealPeriod??"LUNCH")===period);
  const [dates, setDates] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [delivery,setDelivery]=useState<{available:boolean;message:string}|null>(null);const menuId=allMenus[0]?.menuId;
  useEffect(()=>{if(preview||!menuId)return;let active=true;const refresh=async()=>{try{const r=await fetch("/api/marketplace/delivery-availability?menuId="+encodeURIComponent(menuId),{cache:"no-store"});const d=await r.json();if(active)setDelivery(r.ok?d:{available:false,message:d.error||"Delivery availability could not load."});}catch{if(active)setDelivery({available:false,message:"Delivery availability could not load. Please refresh."});}};void refresh();const timer=setInterval(()=>{if(document.visibilityState==="visible")void refresh();},30000);return()=>{active=false;clearInterval(timer);};},[menuId,preview]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const groups = groupPlanMenus(menus);
  const chosen = selectedPlanMenus(menus.filter(menu => dates.includes(menu.serviceDate)), selected, quantity);
  const chosenIds = chosen.map((menu) => menu.menuId);
  const availableDays = groups.filter(([, options]) => options.some((menu) => menu.servings >= quantity));
  const totals = planTotals(chosen, quantity);
  const review = useCheckoutQuote(preview || chosen.length < 3 ? null : { menuIds: chosenIds, quantity });
  const enoughDays = chosen.length >= 3 && chosen.length <= 7;
  function choose(menu: PlanMenu) {
    if (busy || menu.servings < quantity) return;
    setSelected(togglePlanMenu(menus, chosenIds, menu));
    setMessage("");
  }
  function selectFirstDays(count: number) {
    setDates(availableDays.slice(0, count).map(([day]) => day)); setSelected([]);
    setMessage("");
  }
  async function createPlan() {
    if (busy || preview || !canReserve || !enoughDays || !delivery?.available || !review.quote) return;
    setBusy(true); setError(false); setMessage("");
    try {
      const response = await fetch("/api/customer/subscriptions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ menuIds: chosenIds, quantity, cod:review.quote.cod, quoteId: review.quote.quoteId, couponCode: review.quote.couponCode }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not reserve those meal days.");
      setMessage(review.quote.cod?"Reserved. Pay each rider in cash at delivery.":data.message + (data.orders.some((order: { amountDue: number }) => order.amountDue > 0) ? " Any amount not covered by your wallet remains due; no online payment was taken." : " Wallet credit covered each day."));
      const due=data.orders.find((o:{amountDue:number})=>o.amountDue>0);
      router.push(due?.id ? "/customer/orders#order-"+encodeURIComponent(due.id) : "/customer/orders#order-history");
      setSelected([]);
      window.dispatchEvent(new Event("paustik-wallet-updated"));
      router.refresh();
    } catch (cause) { setError(true); setMessage(cause instanceof Error ? cause.message : "Could not reserve those meal days."); }
    finally { setBusy(false); }
  }
  return <div className="kitchen-plan-builder">
    <div className="kitchen-plan-selection">
      <div className="kitchen-plan-period">
        <label><UiText text="Subscription meal period"/><select value={period} disabled={busy} onChange={e=>{setPeriod(e.target.value);setDates([]);setSelected([]);setMessage("");}}><option value="BREAKFAST"><UiText text="Breakfast"/></option><option value="LUNCH"><UiText text="Lunch"/></option><option value="DINNER"><UiText text="Dinner"/></option></select></label>
        <label><UiText text="Servings per day"/><select value={quantity} disabled={busy} onChange={(event) => { const count = Number(event.target.value); setQuantity(count); setSelected(selectedPlanMenus(menus, selected, count).map((menu) => menu.menuId)); setMessage(""); }}>{[1, 2, 3, 4, 5, 6].map((count) => <option key={count} value={count}>{count}</option>)}</select></label>
        <small><UiText text="Each plan covers one period. Reserve a separate plan for another period."/></small>
      </div>
      <div className="kitchen-plan-settings kitchen-plan-date-heading"><div><h3><UiText text="1. Choose your dates"/></h3><p><UiText text="Select 3–7 dates, then expand each selected day to choose one meal."/></p></div></div>
      <div className="kitchen-plan-mobile-review"><span><strong>{dates.length} <UiText text="dates selected"/> · {chosen.length} <UiText text="meals chosen"/></strong><small>{review.quote ? kitchenMoney(review.quote.total) : kitchenMoney(totals.meals)} <UiText text={review.quote ? "including delivery" : "food subtotal"}/></small></span><a href="#plan-summary-title"><UiText text={"Review plan ↓"}/></a></div>
      <div className="kitchen-plan-presets" role="group" aria-label={t("Select first available days:")}><span><UiText text={"Select first available days:"}/></span>{[3, 4, 5, 6, 7].map((count) => <button key={count} type="button" disabled={busy || availableDays.length < count} onClick={() => selectFirstDays(count)}>{count}{" "}<UiText text={"days"}/></button>)}<button type="button" disabled={busy || dates.length === 0} onClick={() => { setDates([]); setSelected([]); setMessage(""); }}><UiText text="Clear"/></button></div>
      {availableDays.length < 3 && <p className="kitchen-plan-notice"><UiText text={"This kitchen currently has"}/>{" "}{availableDays.length}{" "}<UiText text={"available"}/>{" "}<UiText text={availableDays.length === 1 ? "day" : "days"}/>{" "}<UiText text={"for"}/>{" "}{quantity} <UiText text={quantity === 1 ? "serving" : "servings"}/><UiText text={". A subscription needs at least three days. Try fewer servings or order an available meal for one day."}/></p>}
      <div className="subscription-date-picker" role="group" aria-label={t("Choose delivery dates")}>{groups.map(([day, options]) => <label key={day}><input type="checkbox" checked={dates.includes(day)} disabled={busy || options.every(menu=>menu.servings<quantity) || (!dates.includes(day)&&dates.length>=7)} onChange={()=>{setDates(current=>current.includes(day)?current.filter(value=>value!==day):[...current,day]);setSelected(current=>current.filter(id=>menus.find(menu=>menu.menuId===id)?.serviceDate!==day));setMessage("");}}/>{kitchenMenuDate(day,locale)}</label>)}</div>
      {dates.length===0 && <p role="status"><UiText text="Select your dates to see their menus."/></p>}
      <div className="kitchen-plan-days">{groups.filter(([day])=>dates.includes(day)).map(([day, dayMenus]) => <details key={day} className="subscription-date-menu"><summary>{kitchenMenuDate(day,locale)} · {t(chosen.find(menu=>menu.serviceDate===day)?.name ?? "Choose a meal")}</summary><fieldset key={day} className="kitchen-plan-day" disabled={busy}><legend>{kitchenMenuDate(day,locale)}</legend><div>{dayMenus.map((menu) => {
        const checked = chosenIds.includes(menu.menuId);
        const unavailable = menu.servings < quantity;
        return <div key={menu.menuId} className="catalog-plan-option"><label className={(checked ? "is-selected " : "") + (unavailable ? "is-unavailable" : "")}><input type="checkbox" checked={checked} disabled={unavailable} onChange={() => choose(menu)} /><span><strong>{t(menu.name)}</strong>{menu.category && <small className={menu.category === "NON_VEGETARIAN" ? "kitchen-option-nonveg" : "kitchen-option-veg"}><UiText text={mealCategoryLabel(menu.category)}/></small>}{menu.components && <small>{menu.components.map(part => t(part)).join(" · ")}</small>}<small>{menu.deliveryTime ?? "12:30"}{" "}<UiText text={"IST ·"}/>{" "}<UiText text={preview ? "Sample availability" : "{count} servings left"} values={{count: menu.servings}}/></small></span><b>{kitchenMoney(menu.price)}<small><UiText text={"/ serving"}/></small></b></label><CatalogDetail title={t(menu.name)} triggerContent={<><span className="catalog-detail-text"><UiText text="View details"/></span><span className="catalog-detail-symbol" aria-hidden="true">ⓘ</span></>}>{close=><><CatalogMealFacts meal={menu} locale={locale} sample={preview}/><div className="catalog-detail-footer"><button type="button" className="button" disabled={busy||unavailable||(!checked&&chosen.length===7&&!chosen.some(item=>item.serviceDate===menu.serviceDate))} onClick={()=>{choose(menu);close();}}><UiText text={checked?"Remove from subscription":"Add to subscription"}/></button></div></>}</CatalogDetail></div>;
      })}</div></fieldset></details>)}</div>
    </div>
    <aside className="kitchen-plan-summary" aria-labelledby="plan-summary-title">
      <span className="eyebrow"><UiText text={"Your weekly table"}/></span><h3 id="plan-summary-title"><UiText text="2. Review your subscription"/></h3><p>{kitchenName}</p>
      <div className="kitchen-plan-progress" role="status"><strong>{chosen.length}{" "}<UiText text={"of 7 days selected"}/></strong><span><UiText text={chosen.length < 3 ? "Choose {count} more to reach the 3-day minimum" : "{count} per day · ready to reserve"} values={{count: chosen.length < 3 ? 3 - chosen.length : quantity}}/></span></div>
      {chosen.length ? <ul className="kitchen-plan-chosen">{chosen.map((menu) => <li key={menu.menuId}><span><strong>{kitchenMenuDate(menu.serviceDate,locale)}</strong><small>{quantity} × {t(menu.name)}</small></span><b>{kitchenMoney(menu.price * quantity)}</b></li>)}</ul> : <p className="kitchen-plan-placeholder"><UiText text={"Your chosen meals and total will appear here."}/></p>}
      {preview ? <dl className="kitchen-plan-totals"><div><dt><UiText text={"Meals ·"}/>{" "}{chosen.length * quantity}{" "}<UiText text={"servings"}/></dt><dd>{kitchenMoney(totals.meals)}</dd></div><div><dt><UiText text={"Delivery ·"}/>{" "}{chosen.length} × ₹30</dt><dd>{kitchenMoney(totals.delivery)}</dd></div><div className="kitchen-plan-total"><dt><UiText text="Total before wallet credit"/></dt><dd>{kitchenMoney(totals.total)}</dd></div></dl> : enoughDays ? <CheckoutReview review={review}/> : <p><UiText text={"Select three different days to see the delivery quote and apply a coupon."}/></p>}
      <p className="kitchen-plan-payment"><UiText text={preview ? "Preview total only. No booking or payment is created." : "Wallet credit is applied at checkout. Review any remaining balance before confirming."}/></p>
      {!preview&&<p className="kitchen-plan-notice" role="status">{t(delivery?.message??"Checking delivery partners…")}</p>}{!preview && !canReserve && <p className="kitchen-plan-notice"><UiText text={"Set your delivery pin above to confirm delivery before reserving."}/></p>}
      {!preview && !enoughDays && <p className="kitchen-plan-notice" id="reservation-minimum"><UiText text="A subscription requires at least three different days; multiple servings on one day still count as one day."/>{availableDays.length >= 3 && <button type="button" className="button button-light" disabled={busy} onClick={() => selectFirstDays(3)}><UiText text="Select first 3 available days"/></button>}</p>}
      <button className="button" type="button" aria-describedby={!enoughDays ? "reservation-minimum" : undefined} disabled={busy || !enoughDays || preview || !canReserve || !delivery?.available || review.savingEmails || !review.quote} onClick={createPlan}><UiText text={preview ? "Sample subscription" : busy ? "Reserving your meals…" : !enoughDays ? "Choose at least 3 days" : "Reserve selected meal days"}/></button>
      <small className="kitchen-plan-terms"><UiText text={"One week only. No automatic renewal. Cancel a day 5+ hours before delivery; eligible paid value less ₹5 returns to your wallet."}/></small>
      {message && <div className={"kitchen-plan-message " + (error ? "is-error" : "")} role={error ? "alert" : "status"}><p><UiText text={message}/></p>{!error && <Link href="/customer/orders#order-history"><UiText text={"View my orders and plans →"}/></Link>}</div>}
    </aside>
  </div>;
}
