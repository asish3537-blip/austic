"use client";

import { CheckoutReview, useCheckoutQuote } from "@/components/checkout-review";
import { UiText, useUiLanguage } from "@/components/ui-language";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { kitchenMenuDate, kitchenMoney, mealCategoryLabel } from "@/lib/customer-kitchen-types";
import { groupPlanMenus, planTotals, selectedPlanMenus, togglePlanMenu, type PlanMenu } from "@/lib/customer-plan-selection";

export function WeeklyPlanPicker({ menus:allMenus, kitchenName, preview = false, canReserve = true }: { menus: PlanMenu[]; kitchenName: string; preview?: boolean; canReserve?: boolean }) {
  const { t,locale } = useUiLanguage();
  const router = useRouter();
  const [period,setPeriod]=useState(allMenus.some(m=>(m.mealPeriod??"LUNCH")==="LUNCH")?"LUNCH":allMenus[0]?.mealPeriod??"LUNCH");
  const menus=allMenus.filter(m=>(m.mealPeriod??"LUNCH")===period);
  const [selected, setSelected] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const [delivery,setDelivery]=useState<{available:boolean;message:string}|null>(null);

  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const groups = groupPlanMenus(menus);
  const chosen = selectedPlanMenus(menus, selected, quantity);
  const chosenIds = chosen.map((menu) => menu.menuId);
  const menuId = reviewing ? chosenIds[0] : undefined;
  useEffect(() => {
    if (preview || !menuId) return;
    const deliveryUrl = "/api/marketplace/delivery-availability?menuId=" + encodeURIComponent(menuId);
    const controller = new AbortController();
    async function checkDelivery() {
      try {
        const response = await fetch(deliveryUrl, { cache: "no-store", signal: controller.signal });
        const data = await response.json();
        if (!controller.signal.aborted) setDelivery(response.ok ? data : { available: false, message: data.error || "Delivery availability could not load." });
      } catch {
        if (!controller.signal.aborted) setDelivery({ available: false, message: "Delivery availability could not load." });
      }
    }
    void checkDelivery();
    const timer = setInterval(() => { if (document.visibilityState === "visible") void checkDelivery(); }, 30000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [menuId, preview]);
  const availableDays = groups.filter(([, options]) => options.some((menu) => menu.servings >= quantity));
  const totals = planTotals(chosen, quantity);
  const enoughDays = chosen.length >= 3 && (!reviewing || chosen.length === selected.length);
  const review = useCheckoutQuote(preview || !reviewing || !canReserve || !enoughDays ? null : { menuIds: chosenIds, quantity });

  function showReview(next: boolean) {
    setReviewing(next);
    setDelivery(null);
    setSelected(chosenIds);
    setMessage("");
    if (!next) review.refresh();
    requestAnimationFrame(() => stepHeading.current?.focus());
  }

  function choose(menu: PlanMenu) {
    if (busy || menu.servings < quantity) return;
    setSelected(togglePlanMenu(menus, chosenIds, menu));
    setMessage("");
  }

  function selectFirstDays(count: number) {
    setSelected(availableDays.slice(0, count).map(([, options]) => options.find((menu) => menu.servings >= quantity)!.menuId));
    setMessage("");
  }

  async function createPlan() {
    if (busy || preview || !canReserve || !enoughDays || !delivery?.available || !review.quote) return;
    setBusy(true); setError(false); setMessage("");
    try {
      const response = await fetch("/api/customer/subscriptions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ menuIds: chosenIds, quantity, quoteId: review.quote.quoteId, couponCode: review.quote.couponCode }) });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 409) {
          review.refresh();
          router.refresh();
        }
        throw new Error(data.error || "Could not reserve those meal days.");
      }
      setMessage(data.message + (data.orders.some((order: { amountDue: number }) => order.amountDue > 0) ? " Any amount not covered by your wallet remains due; no online payment was taken." : " Wallet credit covered each day."));
      router.push("/customer/orders#order-history");
      setSelected([]);
      window.dispatchEvent(new Event("paustik-wallet-updated"));
      router.refresh();
    } catch (cause) { setError(true); setMessage(cause instanceof Error ? cause.message : "Could not reserve those meal days."); }
    finally { setBusy(false); }
  }

  return <div className="kitchen-plan-steps">
    {!reviewing ? <div className="kitchen-plan-selection"><label><UiText text={"Subscription meal period"}/><select value={period} onChange={e=>{setPeriod(e.target.value);setSelected([]);setMessage("");}}><option value="BREAKFAST"><UiText text={"Breakfast"}/></option><option value="LUNCH"><UiText text={"Lunch"}/></option><option value="DINNER"><UiText text={"Light dinner"}/></option></select><small><UiText text={"Each plan covers one period. Reserve a separate plan for another period."}/></small></label>
      <div className="kitchen-plan-settings"><div><h3 tabIndex={-1} ref={stepHeading}><UiText text="1. Choose your days and meals"/></h3><p><UiText text={"Select one meal per day. You can change each choice before reserving."}/></p></div><label><UiText text="Servings per day"/><select aria-label={t("Servings per day")} value={quantity} disabled={busy} onChange={(event) => { const count = Number(event.target.value); setQuantity(count); setSelected(selectedPlanMenus(menus, selected, count).map((menu) => menu.menuId)); setMessage(""); }}>{[1, 2, 3, 4, 5, 6].map((count) => <option key={count} value={count}>{count}</option>)}</select></label></div>
      <div className="kitchen-plan-presets" role="group" aria-label="Quick selection"><span><UiText text={"Select first available days:"}/></span>{[3, 5, 6, 7].map((count) => <button key={count} type="button" disabled={busy || availableDays.length < count} onClick={() => selectFirstDays(count)}>{count}{" "}<UiText text={"days"}/></button>)}<button type="button" disabled={busy || chosen.length === 0} onClick={() => { setSelected([]); setMessage(""); }}><UiText text="Clear"/></button></div>
      {availableDays.length < 3 && <p className="kitchen-plan-notice"><UiText text={"This kitchen currently has"}/>{" "}{availableDays.length}{" "}<UiText text={"available"}/>{" "}<UiText text={availableDays.length === 1 ? "day" : "days"}/>{" "}<UiText text={"for"}/>{" "}{quantity} <UiText text={quantity === 1 ? "serving" : "servings"}/><UiText text={". A subscription needs at least three days. Try fewer servings or order an available meal for one day."}/></p>}
      <div className="kitchen-plan-days">{groups.map(([day, dayMenus]) => <fieldset key={day} className="kitchen-plan-day" disabled={busy}><legend>{kitchenMenuDate(day,locale)}</legend><div>{dayMenus.map((menu) => {
        const checked = chosenIds.includes(menu.menuId);
        const unavailable = menu.servings < quantity;
        return <label key={menu.menuId} className={(checked ? "is-selected " : "") + (unavailable ? "is-unavailable" : "")}><input type="checkbox" checked={checked} disabled={unavailable} onChange={() => choose(menu)} /><span><strong>{menu.name}</strong>{menu.category && <small className={menu.category === "NON_VEGETARIAN" ? "kitchen-option-nonveg" : "kitchen-option-veg"}><UiText text={mealCategoryLabel(menu.category)}/></small>}{menu.components && <small>{menu.components.join(" · ")}</small>}<small>{menu.deliveryTime ?? "12:30"}{" "}<UiText text={"IST ·"}/>{" "}<UiText text={preview ? "Sample availability" : unavailable ? `Only ${menu.servings} servings left` : `${menu.servings} servings left`}/></small></span><b>{kitchenMoney(menu.price)}<small><UiText text={"/ serving"}/></small></b></label>;
      })}</div></fieldset>)}</div>
      <div className="kitchen-plan-next">
        <p role="status"><UiText text="{count} of 7 days selected" values={{ count: chosen.length }}/></p>
        <button className="button" type="button" disabled={!enoughDays} onClick={() => showReview(true)}><UiText text="Review subscription"/></button>
      </div>
      {!enoughDays && <p><UiText text="Choose at least 3 different days to continue."/></p>}
      {preview && <p><UiText text="Preview total only. No booking or payment is created."/></p>}
      {!preview && !canReserve && <p className="kitchen-plan-notice"><UiText text="Set your delivery pin above to confirm delivery before reserving."/></p>}
    </div> :
    <aside className="kitchen-plan-summary" aria-labelledby="plan-summary-title">
      <span className="eyebrow"><UiText text={"Your weekly table"}/></span><h3 id="plan-summary-title" tabIndex={-1} ref={stepHeading}><UiText text="2. Review your subscription"/></h3><p>{kitchenName}</p><button className="plain-button" type="button" disabled={busy} onClick={() => showReview(false)}><UiText text="Edit meal days"/></button>
      <div className="kitchen-plan-progress" role="status"><strong>{chosen.length}{" "}<UiText text={"of 7 days selected"}/></strong><span><UiText text={chosen.length < 3 ? `Choose ${3 - chosen.length} more ${3 - chosen.length === 1 ? "day" : "days"} to reach the minimum` : `${quantity} ${quantity === 1 ? "serving" : "servings"} each day · ready to reserve`}/></span></div>
      {chosen.length ? <ul className="kitchen-plan-chosen">{chosen.map((menu) => <li key={menu.menuId}><span><strong>{kitchenMenuDate(menu.serviceDate,locale)}</strong><small>{quantity} × {menu.name} · {menu.deliveryTime} IST</small></span><b>{kitchenMoney(menu.price * quantity)}</b></li>)}</ul> : <p className="kitchen-plan-placeholder"><UiText text={"Your chosen meals and total will appear here."}/></p>}
      {preview ? <dl className="kitchen-plan-totals"><div><dt><UiText text={"Meals ·"}/>{" "}{chosen.length * quantity}{" "}<UiText text={"servings"}/></dt><dd>{kitchenMoney(totals.meals)}</dd></div><div><dt><UiText text={"Delivery ·"}/>{" "}{chosen.length} × ₹30</dt><dd>{kitchenMoney(totals.delivery)}</dd></div><div className="kitchen-plan-total"><dt><UiText text="Total before wallet credit"/></dt><dd>{kitchenMoney(totals.total)}</dd></div></dl> : !enoughDays ? <p role="alert"><UiText text="Availability changed. Edit your meal days before reserving."/></p> : canReserve && <CheckoutReview review={review}/>}
      <p className="kitchen-plan-payment"><UiText text={preview ? "Preview total only. No booking or payment is created." : "Wallet credit is applied at checkout. Review any remaining balance before confirming."}/></p>
      {!preview&&<p className="kitchen-plan-notice" role="status"><UiText text={delivery?.message ?? "Checking delivery partners…"}/></p>}{!preview && !canReserve && <p className="kitchen-plan-notice"><UiText text={"Set your delivery pin above to confirm delivery before reserving."}/></p>}
      <button className="button" type="button" disabled={busy || !enoughDays || preview || !canReserve || !delivery?.available || !review.quote} onClick={createPlan}>{preview ? "Sample subscription" : busy ? "Reserving your meals…" : !enoughDays ? <UiText text="Choose at least 3 days"/> : <UiText text="Reserve selected meal days"/>}</button>
      <small className="kitchen-plan-terms"><UiText text={"One week only. No automatic renewal. Cancel a day 5+ hours before delivery; eligible paid value less ₹5 returns to your wallet."}/></small>
      {message && <div className={"kitchen-plan-message " + (error ? "is-error" : "")} role={error ? "alert" : "status"}><p><UiText text={message}/></p>{!error && <Link href="/customer/orders#order-history"><UiText text={"View my orders and plans →"}/></Link>}</div>}
    </aside>}
  </div>;
}
