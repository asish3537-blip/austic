"use client";
import {MealDietMark} from "./kitchen-diet-marks";
import {OrderSwipe} from "./order-swipe";
import {mealWeek} from "@/lib/meal-week";
import {mealDisplaySubtotal} from "@/lib/meal-delivery-display";
import { CatalogDetail } from "@/components/catalog-detail";
import { CatalogMealFacts, MealCatalogPhoto } from "@/components/catalog-meal";
import { CheckoutReview, useCheckoutQuote } from "@/components/checkout-review";
import { useAddressDeliveryAvailability } from "./saved-delivery-address";
import "./order-choice.css";
import { UiDate, UiText, useUiLanguage } from "@/components/ui-language";
import {useBookingMode} from "./meal-booking-mode";
import Link from "next/link";
import { useEffect,useRef,useState } from "react";
import {MealLayoutToggle,WeeklyMealPlanNote,type MealLayout} from "./meal-layout";
import { kitchenMenuDate, kitchenMoney } from "@/lib/customer-kitchen-types";
import { groupPlanMenus, planTotals, selectedPlanMenus, weeklyPlanSelectionState, type PlanMenu } from "@/lib/customer-plan-selection";
import {SUBSCRIPTION_PRESETS,MIN_SUBSCRIPTION_DAYS} from "@/lib/subscription-availability";
import type { PreparedPlanRenewal } from "@/lib/plan-renewal";
import { useCustomerCart } from "./customer-cart-provider";
import { buildPlanDraft,planDraftKey,planPeriodSchema,resumePlanDraft,type PlanDraft,type PlanSelection,type PlanPeriod } from "@/lib/customer-plan-draft";

/** Show missing days explicitly. Keep later published dates available for selection. */
export function menuWeek(all:PlanMenu[], groups:ReturnType<typeof groupPlanMenus>){
  const start=all.map(m=>m.serviceDate).sort()[0];
  if(!start)return groups;
  const byDay=new Map(groups);
  const first=Date.parse(start+"T00:00:00Z");
  if(!Number.isFinite(first))return groups;
  const week=Array.from({length:7},(_,i):[string,PlanMenu[]]=>{
    const date=new Date(first+i*86400000).toISOString().slice(0,10);
    return [date,byDay.get(date)??[]];
  });
  return [...week,...groups.filter(([date])=>date>week[6][0])];
}

const steps=["Choose dates","Choose meals","Review & reserve"] as const;
type Step=0|1|2;

type PickerProps={menus:PlanMenu[];kitchenName:string;kitchenId?:string;preview?:boolean;canReserve?:boolean;renewal?:PreparedPlanRenewal|null;renewalRequested?:boolean;renewalId?:string;draftPeriod?:string};
export function WeeklyPlanPicker(props:PickerProps){
  const cart=useCustomerCart();
  if(!props.preview&&props.kitchenId&&cart&&!cart.ready)return <p role="status"><UiText text="Loading cart…"/></p>;
  const requested=planPeriodSchema.safeParse(props.draftPeriod);
  const drafts=(!props.preview&&props.kitchenId?cart?.planDrafts.filter(d=>d.kitchenId===props.kitchenId&&d.renewalId===props.renewalId):[])??[];
  const draft=requested.success?drafts.find(d=>d.period===requested.data):drafts[0];
  return <WeeklyPlanWizard {...props} initialDraft={draft}/>;
}
function WeeklyPlanWizard({menus:allMenus,kitchenName,kitchenId,preview=false,canReserve=true,renewal,renewalRequested=false,renewalId,draftPeriod,initialDraft}:PickerProps&{initialDraft?:PlanDraft}){
  const { t,locale } = useUiLanguage();
  const cart=useCustomerCart();
  const [mealView,setMealView]=useState<MealLayout>("list");
  const [reservationDestination,setReservationDestination]=useState<{href:string;label:string}|null>(null);
  const heading=useRef<HTMLHeadingElement>(null);
  const booking=useBookingMode()&&!preview&&!!cart&&!!kitchenId;
  const focusNext=useRef(false);
  const dayTabs=useRef<HTMLDivElement>(null);
  const [selection,setSelection]=useState<PlanSelection>(()=>{
    if(initialDraft)return resumePlanDraft(initialDraft,allMenus);
    const requested=planPeriodSchema.safeParse(draftPeriod),renewed=planPeriodSchema.safeParse(renewal?.period);
    const first=(["LUNCH","BREAKFAST","DINNER"] as const).find(p=>new Set(allMenus.filter(m=>(m.mealPeriod??"LUNCH")===p&&m.servings>0).map(m=>m.serviceDate)).size>=MIN_SUBSCRIPTION_DAYS);
    const fallback=planPeriodSchema.safeParse(allMenus[0]?.mealPeriod);
    const period=requested.success?requested.data:renewed.success?renewed.data:first??(fallback.success?fallback.data:"LUNCH");
    return {step:0,period,dates:renewal?.period===period?renewal.dateIds:[],menuIds:renewal?.period===period?renewal.menuIds:[],quantity:Math.min(5,renewal?.quantity??1)};
  });
  const selectionRef=useRef(selection);
  const draftSnapshots=useRef(new Map(initialDraft?[[initialDraft.period,initialDraft]]:[]));
  const {step,activeDate,period,dates,menuIds:selected,quantity}=selection;
  const keyFor=(p:PlanPeriod)=>kitchenId?planDraftKey({kitchenId,period:p,renewalId}):"";
  const snapshotFor=(p:PlanPeriod)=>draftSnapshots.current.get(p)??cart?.planDrafts.find(d=>d.kitchenId===kitchenId&&d.renewalId===renewalId&&d.period===p);
  function apply(patch:Partial<PlanSelection>){
    const next={...selectionRef.current,...patch};selectionRef.current=next;setSelection(next);
    if(preview||!kitchenId||!cart)return;
    const draft=buildPlanDraft(kitchenId,kitchenName,renewalId,next,allMenus,snapshotFor(next.period));
    if(draft){draftSnapshots.current.set(next.period,draft);cart.savePlanDraft(draft);}
    else if(!next.dates.length){draftSnapshots.current.delete(next.period);cart.removePlanDraft(keyFor(next.period));}
  }
  function selectedDate(id:string){return allMenus.find(m=>m.menuId===id)?.serviceDate??snapshotFor(period)?.meals.find(m=>m.menuId===id)?.serviceDate;}
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const menus=allMenus.filter(m=>(m.mealPeriod??"LUNCH")===period);
  const groups=groupPlanMenus(menus);
  const {available:availableDays,days,chosen,remaining,readyDates,readyReview}=weeklyPlanSelectionState(menus,dates,selected,quantity);
  const chosenIds=chosen.map(menu=>menu.menuId);
  const totals=planTotals(chosen,quantity);
  const dayIndex=Math.max(0,days.findIndex(([day])=>day===activeDate));
  const current=days[dayIndex];
  const [day, dayMenus]=current??["",[]];
  const chosenToday=chosen.find(menu=>menu.serviceDate===day);
  const review=useCheckoutQuote(!booking&&!preview&&step===2&&readyReview?{menuIds:chosenIds,quantity}:null,true,renewal?.addressId);
  const delivery=useAddressDeliveryAvailability(!booking&&!preview&&step===2&&readyReview?chosen[0]?.menuId:undefined,review.quote?.addressId??review.addressId);
  const reserved=useRef(false);
  useEffect(()=>{
    if(!focusNext.current)return;
    focusNext.current=false;
    heading.current?.focus({preventScroll:true});
    heading.current?.scrollIntoView({block:"start",behavior:"instant"});
  },[step,activeDate]);

  useEffect(()=>{
    if(step===1)dayTabs.current?.querySelector("[aria-pressed=true]")?.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
  },[step,activeDate]);

  function navigate(next:Step,date?:string){
    if(busy||reserved.current)return;
    focusNext.current=true;
    apply({step:next,...(date!==undefined?{activeDate:date}:{})});
    setMessage("");setError(false);
  }
  function choose(menu:PlanMenu){
    if(busy||menu.servings<quantity||chosenIds.includes(menu.menuId))return;
    apply({menuIds:[...selected.filter(id=>selectedDate(id)!==menu.serviceDate),menu.menuId]});
    setMessage("");
  }
  function selectFirstDays(count:number){
    const next=availableDays.slice(0,count).map(([day])=>day);
    apply({dates:next,menuIds:selected.filter(id=>next.includes(selectedDate(id)??""))});
    setMessage("");
  }
  function chooseDatesNext(){
    if(!readyDates)return;
    // Preselect unambiguous days, but always let customers review the meal list.
    const picks=days.map(([date,options])=>{
      const saved=chosen.find(menu=>menu.serviceDate===date);
      const eligible=options.filter(menu=>menu.servings>=quantity);
      return saved??(eligible.length===1?eligible[0]:undefined);
    });
    apply({menuIds:picks.flatMap(menu=>menu?[menu.menuId]:[])});
    navigate(1,days.find((_,index)=>!picks[index])?.[0]??days[0]?.[0]);
  }
  const matchingMeals=chosenToday?.mealId?days.flatMap(([date,options])=>{
    if(!remaining.includes(date))return [];
    const match=options.find(m=>m.mealId===chosenToday.mealId&&m.servings>=quantity);
    return match?[match]:[];
  }):[];
  function nextMeal(){
    if(!chosenToday)return;
    if(dayIndex<days.length-1){navigate(1,days[dayIndex+1][0]);return;}
    if(readyReview){navigate(2);return;}
    if(remaining.length)navigate(1,remaining[0]);
  }
  async function createPlan(){
    if(busy||reserved.current||step!==2||preview||(!canReserve&&!review.addressId)||!readyReview||!delivery?.available||!review.quote||review.savingEmails)return;
    setBusy(true);setError(false);setMessage("");
    try{
      const response=await fetch("/api/customer/subscriptions",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        menuIds:chosenIds,quantity,cod:review.quote.cod,skipWallet:review.quote.skipWallet,quoteId:review.quote.quoteId,addressId:review.quote.addressId,couponCode:review.quote.couponCode
      })});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"Could not reserve those meal days.");
      if(typeof data.subscriptionId!=="string"||!Array.isArray(data.orders)||!data.orders.length)throw Error("Could not confirm the reservation. Check your cart before retrying.");
      reserved.current=true;
      setMessage(data.message);
      if(kitchenId&&cart){cart.removePlanDraft(keyFor(period));draftSnapshots.current.delete(period);}
      const due=data.orders.find((order:{amountDue:number})=>order.amountDue>0);
      window.dispatchEvent(new Event("paustik-cart-refresh"));
      window.dispatchEvent(new Event("paustik-wallet-updated"));
      setReservationDestination(due?.id?{href:"/customer/cart",label:"View cart"}:{href:"/customer/orders?plans=1#plan-"+encodeURIComponent(data.subscriptionId),label:"View orders"});
    }catch(cause){setError(true);setMessage(cause instanceof Error?cause.message:"Could not reserve those meal days.");}
    finally{if(!reserved.current)setBusy(false);}
  }
  const calendarWeek=mealWeek(menuWeek(allMenus,groups).map(([d])=>d),locale);
  const datesAction=(<button type="button" className="button" disabled={busy||!readyDates} onClick={chooseDatesNext}><span><UiText text="Next: choose meals"/></span><span className="pk-step-arrow" aria-hidden="true">→</span></button>);
  const mealAction=(<button type="button" className="button" disabled={!chosenToday||busy} onClick={nextMeal}><span><UiText text={dayIndex<days.length-1?"Next day":readyReview?"Review plan":"Choose remaining meals"}/></span><span className="pk-step-arrow" aria-hidden="true">→</span></button>);
  const missingDates=dates.filter(date=>!groups.some(([d])=>d===date));
  const unavailableChoices=selected.filter(id=>!chosenIds.includes(id));
  return <div className="weekly-subscription-wizard pk-calendar-first" data-step={step}>
    {step!==0&&!reservationDestination&&!preview&&kitchenId&&cart&&dates.length>0&&<div className="kitchen-plan-notice" role="status"><strong><UiText text={cart.planDrafts.some(d=>planDraftKey(d)===keyFor(period))?"Meal plan saved in your cart":"Save meal plan in your cart"}/></strong> · <Link className="text-link" href="/customer/cart" onClick={()=>apply({})}><UiText text="View cart"/></Link><p><UiText text="Continue your selection anytime. No booking or payment has been made yet."/></p></div>}
    {!preview&&(missingDates.length>0||unavailableChoices.length>0)&&<p className="kitchen-plan-notice" role="status"><UiText text="Some saved dates or meals are no longer available. Review them before reserving."/></p>}
    <ol className="subscription-stepper" aria-label={t("Subscription steps")}>
      {steps.map((label,index)=><li key={label} data-current={step===index} data-complete={step>index} aria-current={step===index?"step":undefined}>
        <button type="button" disabled={busy||index>step} onClick={()=>navigate(index as Step,index===1?remaining[0]??days[0]?.[0]:undefined)}><b aria-hidden="true">{step>index?"✓":index+1}</b><span><UiText text={label}/></span></button>
      </li>)}
    </ol>
    {renewalRequested&&step===0&&<p className="kitchen-plan-notice" role="status"><UiText text={renewal?"{count} of {total} previous choices are available. Review your dates, dishes and price before reserving.":"We couldn’t reuse this plan. Choose meals from the current menu."} values={{count:renewal?.menuIds.length??0,total:renewal?.requestedDays??0}}/></p>}

    {step===0&&<div className="subscription-step-panel">
      <h3 ref={heading} tabIndex={-1}>{calendarWeek?.title??t("Choose your delivery dates")}</h3>
      {calendarWeek&&<div className="pk-calendar-range">{calendarWeek.range}</div>}
      <div className="kitchen-plan-period">
        <div className="pk-periods" role="group" aria-label={t("Meal period")}>
          {["BREAKFAST","LUNCH","DINNER"].map((p,index)=><button key={p} type="button" aria-pressed={period===p} disabled={busy} onClick={()=>{
            if(p!==period){const target=p as PlanPeriod,saved=snapshotFor(target);apply(saved?resumePlanDraft(saved,allMenus):{period:target,dates:[],menuIds:[],step:0,activeDate:undefined});setMessage("");}
          }}>{t(["Breakfast","Lunch","Dinner"][index])}</button>)}
        </div>
        <label><UiText text="Servings per day"/><select value={quantity} disabled={busy} onChange={event=>{
          const count=Number(event.target.value);
          apply({quantity:count,menuIds:selectedPlanMenus(menus,selected,count).map(menu=>menu.menuId),dates:dates.filter(date=>groups.find(([day])=>day===date)?.[1].some(menu=>menu.servings>=count))});
          setMessage("");
        }}>{[1,2,3,4,5].map(count=><option key={count} value={count}>{count}</option>)}</select></label>
      </div>
      {preview?<p role="status"><UiText text="Preview total only. No booking or payment is created."/></p>:
        !canReserve&&!review.addressId&&<p role="status"><UiText text="Set your delivery pin to confirm delivery before reserving."/></p>}
      <p className="pk-calendar-min"><UiText text="Choose at least 3 days"/></p>
      <div className="kitchen-plan-presets" role="group" aria-label={t("Select first available days:")}>
        {SUBSCRIPTION_PRESETS.map(count=><button key={count} type="button" aria-pressed={dates.length===count} disabled={availableDays.length<count} onClick={()=>selectFirstDays(count)}>{count} <UiText text="days"/></button>)}
        <button type="button" disabled={!dates.length} onClick={()=>apply({dates:[],menuIds:[],activeDate:undefined,step:0})}><UiText text="Clear"/></button>
      </div>
      {!allMenus.length&&<p role="status"><UiText text="No menu published"/></p>}
      <div className="subscription-date-picker pk-week plan-date-only" role="group" aria-label={t("Choose delivery dates")}>
        {[...menuWeek(allMenus,groups),...missingDates.filter(date=>!menuWeek(allMenus,groups).some(([d])=>d===date)).map((date):[string,PlanMenu[]]=>[date,[]])].map(([date,options],index)=>{
          const dateSelected=dates.includes(date);
          return <label key={date} data-later={index===7||undefined} className={dateSelected?"is-selected":""}>
            <input type="checkbox" checked={dateSelected} disabled={(!dateSelected&&(dates.length>=7||options.every(menu=>menu.servings<quantity)))} onChange={()=>{
              apply({dates:dates.includes(date)?dates.filter(value=>value!==date):[...dates,date],menuIds:selected.filter(id=>selectedDate(id)!==date)});
              setMessage("");
            }}/>
            <span className="pk-day"><strong>{new Intl.DateTimeFormat(locale,{weekday:"short",day:"numeric",month:"short",timeZone:"UTC"}).format(new Date(date+"T00:00:00Z"))}</strong>
              {!options.length?<small>{t("No menu published")}</small>:options.every(menu=>menu.servings<quantity)?<small>{t(options.some(menu=>menu.servings>0)?"Not enough servings":"Sold out")}</small>:null}
            </span>
          </label>;
        })}
      </div>
      {availableDays.length<MIN_SUBSCRIPTION_DAYS&&<p className="kitchen-plan-notice"><UiText text="A subscription needs at least three days. Try fewer servings or a different meal period."/></p>}
      <div className="subscription-step-actions pk-calendar-action">
        <span role="status">{dates.length} <UiText text="dates selected"/></span>
        {datesAction}
      </div>
    </div>}

    {step===1&&<div className="subscription-step-panel kitchen-plan-selection">
      <h3 ref={heading} tabIndex={-1}><UiText text="Choose a meal for each date"/></h3>
      <div className="subscription-day-tabs" ref={dayTabs} role="group" aria-label={t("Choose delivery dates")}>
        {days.map(([date])=><button key={date} type="button" aria-pressed={date===day} className={date===day?"is-active":""} disabled={busy} onClick={()=>navigate(1,date)}>
          {kitchenMenuDate(date,locale)} {chosen.some(menu=>menu.serviceDate===date)&&<span aria-label={t("Meal selected")}>✓</span>}
        </button>)}
      </div>
      <div className="subscription-day-heading"><strong>{day?kitchenMenuDate(day,locale):"—"}</strong><span><UiText text="Day {count} of {total}" values={{count:dayIndex+1,total:days.length}}/></span></div>
      {preview?<p role="status"><UiText text="Preview total only. No booking or payment is created."/></p>:
        !canReserve&&!review.addressId&&<p role="status"><UiText text="Set your delivery pin to confirm delivery before reserving."/></p>}
      <p className="subscription-step-hint"><UiText text="Select one meal for this date."/> · {quantity} <UiText text={quantity===1?"serving":"servings"}/></p>
      <div className="subscription-step-actions subscription-day-navigation">
        <button type="button" className="button button-quiet pk-step-back" aria-label={t(dayIndex>0?"Previous day":"Back to dates")} title={t(dayIndex>0?"Previous day":"Back to dates")} disabled={busy} onClick={()=>dayIndex>0?navigate(1,days[dayIndex-1][0]):navigate(0)}><span className="pk-step-arrow" aria-hidden="true">←</span></button>
        {mealAction}
      </div>
      <MealLayoutToggle view={mealView} onChange={setMealView}/>
      <fieldset data-view={mealView} className="kitchen-plan-day subscription-day-options plan-list-options" disabled={busy} tabIndex={0}>
        <legend className="visually-hidden">{day?kitchenMenuDate(day,locale):t("Choose meals")}</legend>
        <div>{dayMenus.map(menu=>{
          const checked=chosenIds.includes(menu.menuId),unavailable=menu.servings<quantity;
          return <div key={menu.menuId} className="catalog-plan-option pk-tappable-plan">
            <label className={(checked?"is-selected ":"")+(unavailable?"is-unavailable":"")}>
              <input type="radio" tabIndex={-1} name="subscription-meal-for-date" checked={checked} disabled={unavailable} onChange={()=>choose(menu)}/>
              <span className="plan-list-check" aria-hidden="true">{checked?"✓":""}</span>
              <MealCatalogPhoto name={menu.name} mealPeriod={menu.mealPeriod} category={menu.category}/>
              <span className="plan-list-facts"><strong>{t(menu.name)}</strong><small>{menu.category&&<><MealDietMark category={menu.category}/> · </>}{menu.deliveryTime??"12:30"} <UiText text="IST"/></small><small><UiText text={unavailable?(menu.servings?"Not enough servings":"Sold out"):preview?"Sample availability":menu.servings===1?"{count} serving left":"{count} servings left"} values={{count:menu.servings}}/></small></span>
              <b>{kitchenMoney(mealDisplaySubtotal(menu.price,menu.deliveryContribution))}</b>
            </label>
            <CatalogDetail title={t(menu.name)} wholeCard>{close=><><CatalogMealFacts meal={menu} locale={locale} sample={preview}/><div className="pk-meal-modal-actions"><WeeklyMealPlanNote/><button type="button" className="button" disabled={busy||unavailable} onClick={()=>{choose(menu);close();}}><UiText text={checked?"Meal selected":"Add to subscription"}/></button></div></>}</CatalogDetail>
          </div>;
        })}</div>
      </fieldset>
      {matchingMeals.length>0&&<button className="pk-fill" type="button" disabled={busy} onClick={()=>{
          apply({menuIds:[...selected.filter(id=>!matchingMeals.some(m=>m.serviceDate===selectedDate(id))),...matchingMeals.map(m=>m.menuId)]});
          const next=remaining.find(date=>!matchingMeals.some(m=>m.serviceDate===date));
          navigate(next?1:2,next);
        }}><UiText text="Repeat on available dates"/> (+{matchingMeals.length})</button>}
        <p className="subscription-selection-summary" role="status">{chosen.length} / {days.length} <UiText text="meals chosen"/> · <strong>{kitchenMoney(chosen.reduce((sum,menu)=>sum+Math.round(mealDisplaySubtotal(menu.price,menu.deliveryContribution,quantity)*100),0)/100)}</strong> <UiText text="Estimated meal subtotal"/></p>
      <div className="subscription-step-actions">{mealAction}</div>
    </div>}

    {step===2&&booking&&<div className="subscription-step-panel pk-plan-cart-ready"><h3 ref={heading} tabIndex={-1}><UiText text="Meal plan saved in your cart"/></h3><p>{kitchenName} · {chosen.length} <UiText text="days"/> · {quantity} <UiText text="servings per day"/></p><ul className="pk-plan-cart-items">{chosen.map(menu=><li key={menu.menuId}><span>{kitchenMenuDate(menu.serviceDate,locale)}<small>{t(menu.name)}</small></span><strong>{kitchenMoney(mealDisplaySubtotal(menu.price,menu.deliveryContribution,quantity))}</strong></li>)}</ul><p><UiText text="Estimated meal subtotal"/> · <strong>{kitchenMoney(chosen.reduce((sum,menu)=>sum+Math.round(mealDisplaySubtotal(menu.price,menu.deliveryContribution,quantity)*100),0)/100)}</strong></p><div className="subscription-step-actions"><button type="button" className="button button-quiet pk-step-back" aria-label={t("Back to meals")} title={t("Back to meals")} onClick={()=>navigate(1,days[0]?.[0])}><span className="pk-step-arrow" aria-hidden="true">←</span></button><Link className="button" href="/customer/cart#meal-review"><span><UiText text="View cart"/></span><span className="pk-step-arrow" aria-hidden="true">→</span></Link></div></div>}
    {step===2&&!booking&&<div className="subscription-step-panel kitchen-plan-summary" aria-labelledby="plan-summary-title">
      <h3 id="plan-summary-title" ref={heading} tabIndex={-1}><UiText text="Review your subscription"/></h3>
      <p>{kitchenName} · {chosen.length} <UiText text="days"/> · {quantity} <UiText text={quantity===1?"serving per day":"servings per day"}/></p>
      <details className="subscription-review-meals" open>
        <summary><strong><UiText text="Selected meals"/></strong><span>{chosen.length} <UiText text="days"/> ⌄</span></summary>
        <ul className="kitchen-plan-chosen">{chosen.map((menu,index)=><li key={menu.menuId}><span><strong>{kitchenMenuDate(menu.serviceDate,locale)}</strong><small>{quantity} × {t(menu.name)} · {menu.deliveryTime} IST</small>
        <details><summary>{t("Ingredients & allergens")}</summary><p>{menu.components?.join(", ")}</p><small>{t("Portions vary by kitchen. Confirm with the kitchen if needed.")}</small><p>{t("Ingredients")} · {menu.ingredients?.join(", ")||t("Not provided")}</p><p>{t("Allergens")} · {menu.allergens?.join(", ")||t("Not provided")}</p></details>
        {review.quote?.platformFees&&<small>{t("Platform fee")} {kitchenMoney(review.quote.platformFees[index])} · {t("ASAP delivery fee")} {kitchenMoney(review.quote.delivery?.[index]??0)}</small>}{review.quote?.paymentDeadlines?.[index]&&<small><UiText text="Pay before"/> <UiDate value={review.quote.paymentDeadlines[index]}/></small>}</span><b>{kitchenMoney(review.quote?.mealDeliveryDisplay?.lines[index]?.food??mealDisplaySubtotal(menu.price,menu.deliveryContribution,quantity))}</b></li>)}</ul>
      </details>
      {preview?<><dl className="kitchen-plan-totals"><div><dt><UiText text="Meals"/></dt><dd>{kitchenMoney(totals.meals)}</dd></div><div><dt><UiText text="Delivery"/></dt><dd>{kitchenMoney(totals.delivery)}</dd></div><div className="kitchen-plan-total"><dt><UiText text="Total before wallet credit"/></dt><dd>{kitchenMoney(totals.total)}</dd></div></dl><p className="kitchen-plan-payment"><UiText text="Preview total only. No booking or payment is created."/></p></>:!reservationDestination&&readyReview&&<fieldset disabled={busy} className="subscription-quote-fields"><CheckoutReview review={review} foodSubtotal={totals.meals} compact/></fieldset>}
      {!reservationDestination&&!preview&&<p className="kitchen-plan-notice" role="status">{t(delivery?.message??"Checking delivery partners…")}</p>}
      {!preview&&!canReserve&&!review.addressId&&<p className="kitchen-plan-notice"><UiText text="Set your delivery pin to confirm delivery before reserving."/></p>}
      {!reservationDestination&&!preview&&readyReview&&delivery?.available&&review.quote&&<p className="kitchen-plan-next"><UiText text={review.quote.amountDue>0?"Next: reserve your meals, then pay from your cart.":"Next: confirm your reservation."}/></p>}
        <small className="kitchen-plan-terms"><UiText text="Pay within two hours or before the earlier meal deadline. Check Orders for cancellation eligibility. Eligible refunds are subject to the ₹5 cancellation fee."/></small>
      {message&&<div className={"kitchen-plan-message "+(error?"is-error":"")} role={error?"alert":"status"}><p><UiText text={message}/></p>{!error&&!reservationDestination&&<Link href="/customer/orders#order-history"><UiText text="View my orders and plans →"/></Link>}</div>}
      <div className="subscription-step-actions">
        <button type="button" className="button button-quiet pk-step-back" aria-label={t("Back to meals")} title={t("Back to meals")} disabled={busy} onClick={()=>navigate(1,days[0]?.[0])}><span className="pk-step-arrow" aria-hidden="true">←</span></button>
        {reservationDestination?<Link className="button pk-subscribe" href={reservationDestination.href}><span><UiText text={reservationDestination.label}/></span><span className="pk-step-arrow" aria-hidden="true">→</span></Link>:review.quote&&!preview?<OrderSwipe key={review.quote.quoteId} total={review.quote.total} discount={review.quote.discount} due={review.quote.amountDue} label="Swipe to reserve" confirmLabel="Reserve meals" disabled={!readyReview||(!canReserve&&!review.addressId)||!delivery?.available||review.savingEmails} busy={busy} onConfirm={()=>void createPlan()}/>:<button type="button" className="button pk-subscribe" disabled><UiText text={preview?"Sample subscription":"Reserve meals"}/></button>}
      </div>
    </div>}
  </div>;
}
