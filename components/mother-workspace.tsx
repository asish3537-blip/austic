"use client";
import {mealUnit} from "@/lib/meal-billing";
import {OrderChoice} from "@/components/order-choice";
import "@/components/order-choice.css";
import {mealSuggestions} from "../lib/meal-suggestions";
import {PartnerWorkHighlights} from "./partner-work-highlights";
import {usePartnerOrdersAnchor} from "@/components/customer-orders-shortcut";
import {kitchenWorkHighlights} from "@/lib/partner-work-highlights";
import {SlideAction} from "./slide-action";
import {CancellationForm} from "./cancellation-form";
import {useOrderGreeting} from "@/components/order-greeting";
import { OrderCalls } from "@/components/order-calls";
import {MealCatalogPhoto} from "@/components/catalog-meal";
import Link from "next/link";
import {useRouter} from "next/navigation";
import { ManualRefreshButton } from "@/components/manual-refresh-button";
import { PickupLiveRoute } from "@/components/delivery-live-route";
import { KitchenPickupCode } from "@/components/kitchen-pickup-code";
import {PartnerIncomePanel} from "@/components/partner-income-panel";
import {MEAL_PRICE_TIERS,suggestedKitchenPrice} from "@/lib/marketplace-rules";
import {indiaDate,slotAllowed} from "@/lib/service-windows";
import {AppIcon} from "@/components/app-icon";
import {SavedMealScheduler} from "@/components/saved-meal-scheduler";
import {MotherLicenceReminder} from "@/components/mother-dashboard-welcome";
import {OrderMilestonesPanel} from "@/components/order-milestones";
import {WorkspaceState} from "@/components/workspace-state";
import {OrderPhotos} from "@/components/order-photos";


import { UiDate, UiText,useUiLanguage } from "@/components/ui-language";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

type MenuItem = {deliveryIncluded?:boolean; ingredients?:string[]; allergens?:string[]; oneTimeOnly?:boolean; mealPeriod?:string; id: string; mealId: string; name: string; description: string | null; category: string; tier: string; components: string[]; deliveryTime: string; price: number; serviceDate: string; servings: number; isAvailable: boolean; isPublished: boolean };
type KitchenInfo = { weeklyCookingLeadMinutes:number; id:string; name: string; approved: boolean; acceptingOrders: boolean; hasLocation: boolean; marketplaceRadiusKm: number; hasFssai:boolean; fssaiReview:string|null };
type MotherOrder = { paymentStatus:string; weeklyPaymentDueAt:string|null; cod?:boolean; quantity:number; id: string; orderNumber: string; status: string; customer: string; items: string[]; total: number; scheduledFor: string; deliveryStatus: string | null };
type Workspace = { kitchen: KitchenInfo; menus: MenuItem[]; orders: MotherOrder[]; earningsRecorded: number; currency: string };

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value + "T00:00:00.000Z"));
}

function money(value: number, currency: string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: currency.trim(), maximumFractionDigits: 0 }).format(value);
}

function MealNameField({initial,onTier}:{initial?:string;onTier:(form:HTMLFormElement)=>void}) {
  const [query,setQuery]=useState("");
  const options=mealSuggestions(query);
  function choose(input: HTMLInputElement, option:typeof options[number]) {
    const form=input.form;
    if(!form)return;
    const [name,description,tier]=option;
    input.value=name;
    const details=form.elements.namedItem("description");
    if(details instanceof HTMLTextAreaElement && (!details.value.trim() || details.value===details.dataset.suggested)){
      details.value=description;
      details.dataset.suggested=description;
    }
    const category=form.elements.namedItem("tier");
    if(category instanceof HTMLSelectElement&&!category.dataset.manual&&(!initial||category.dataset.suggested)){
      category.value=tier;
      category.dataset.suggested=tier;
      onTier(form);
    }
    setQuery("");
  }
  return <div style={{display:"grid",gap:8}}>
    <label><UiText text="Meal name"/><input name="name" required minLength={3} maxLength={90}
      defaultValue={initial??""} autoComplete="off" placeholder="e.g. Roti and paneer"
      onChange={e=>{
        const value=e.currentTarget.value;
        const exact=mealSuggestions(value).find(([name])=>name.toLowerCase()===value.trim().toLowerCase());
        if(exact)choose(e.currentTarget,exact);
        else setQuery(value);
      }}/></label>
    {options.length>0&&<div style={{display:"flex",gap:8,flexWrap:"wrap"}} aria-label="Meal suggestions" role="group">
      {options.map(option=><button type="button" key={option[0]} className="button button-quiet"
        onClick={e=>{
          const field=e.currentTarget.form?.elements.namedItem("name");
          if(field instanceof HTMLInputElement){choose(field,option);field.focus();}
        }}>{option[0]} · <UiText text={MEAL_PRICE_TIERS[option[2]].label}/></button>)}
    </div>}
  </div>;
}

export function MotherWorkspace() {
  const greet=useOrderGreeting();
  const router=useRouter();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [loading, setLoading] = useState(true);
  usePartnerOrdersAnchor("MOTHER",!loading&&!!workspace);
  const [problem, setProblem] = useState("");
  const [message, setMessage] = useState("");
  const {language:menuLang,locale}=useUiLanguage();
  const openedOrderAnchor = useRef("");
  const orderCount = workspace?.orders.length ?? 0;
  useEffect(()=>{
    function openLinkedOrder() {
      const id = window.location.hash.slice(1);
      if (!id.startsWith("order-")) { openedOrderAnchor.current=""; return; }
      if (openedOrderAnchor.current===id) return;
      const row = document.getElementById(id);
      const group = row?.closest<HTMLDetailsElement>("details.kitchen-order-day");
      if (!group || !row) return;
      openedOrderAnchor.current=id;
      group.open=true;
      row.scrollIntoView({block:"start"});
    }
    openLinkedOrder();
    window.addEventListener("hashchange",openLinkedOrder);
    return ()=>window.removeEventListener("hashchange",openLinkedOrder);
  },[orderCount]);
  const [priceDraft,setPriceDraft]=useState<number|null>(null);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [newSpecial,setNewSpecial]=useState(false);
  const [newMealVersion,setNewMealVersion]=useState(0);
  const [busyId, setBusyId] = useState("");
  const [menuDate,setMenuDate]=useState(()=>indiaDate(new Date()));
  const [allDates,setAllDates]=useState(false);
  const [marketplaceRadiusKm, setMarketplaceRadiusKm] = useState(25);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/mother/menu", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load your kitchen workspace.");
      setWorkspace(data);
      setMarketplaceRadiusKm(25);
      setProblem("");
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Could not load your kitchen workspace.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void refresh(); }, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  function suggestMealPrice(form:HTMLFormElement|null) {
    if(editing||!form)return;
    const price=form.elements.namedItem("price");
    const tier=form.elements.namedItem("tier");
    const period=form.elements.namedItem("mealPeriod");
    if(!(price instanceof HTMLInputElement)||price.dataset.edited||!(tier instanceof HTMLSelectElement)||!(period instanceof HTMLSelectElement))return;
    price.value=String(suggestedKitchenPrice(period.value,tier.value));
    setPriceDraft(Number(price.value));
  }

  const [mealSave,setMealSave]=useState<{text:string;error?:boolean}|null>(null);

  async function saveMenu(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMealSave(null);
    setBusyId("menu");
    setMessage("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const deliveryTime=String(form.get("deliveryTime")||"12:30");
    const mealPeriod=String(form.get("mealPeriod")||"LUNCH");
    const payload = {
      name: String(form.get("name") || ""),
      description: String(form.get("description") || ""),
      oneTimeOnly: form.get("oneTimeOnly") === "on",
      tier: String(form.get("tier") || "BASE"),
      mealPeriod,
      components: [],
      price: Number(form.get("price")),
      servings: Number(form.get("servings")),
      serviceDate: editing?.serviceDate || String(form.get("serviceDate") || ""),
      deliveryTime,

    };
    try {
      const response = await fetch(editing ? "/api/mother/menu/" + editing.id : "/api/mother/menu", {
        method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing ? { ...payload, isAvailable: true } : payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save this menu item.");
      setMealSave({text:data.message || (data.published ? "Menu item updated and visible to customers." : "Menu item saved.")});
      setMenuDate(payload.serviceDate);
      setPriceDraft(null);setEditing(null);
      formElement.reset();
      setNewMealVersion(v=>v+1);
      await refresh();
    } catch (error) {
      setMealSave({text:error instanceof Error ? error.message : "Could not save this menu item.",error:true});
    } finally {
      setBusyId("");
    }
  }

  async function pinKitchen() {
    setBusyId("location");
    setMessage("Paustik uses your kitchen pin to check courier arrival. It is shared with the assigned courier for orders.");
    if (!navigator.geolocation) {
      setMessage("This device cannot provide browser location.");
      setBusyId("");
      return;
    }
    navigator.geolocation.getCurrentPosition(async (position) => {
      try {
        const response = await fetch("/api/mother/kitchen/location", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ latitude: position.coords.latitude, longitude: position.coords.longitude, consent: true, marketplaceRadiusKm }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not save the kitchen pickup pin.");
        setMessage(data.message);
        await refresh();
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Could not save the kitchen pickup pin.");
      } finally {
        setBusyId("");
      }
    }, (error) => {
      setMessage(error.code === error.PERMISSION_DENIED ? "Location permission was declined. Enable it in your browser settings to set a kitchen pickup pin." : "Could not read your location. Try again when GPS is available.");
      setBusyId("");
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
  }

  async function publishDrafts() {
    setBusyId("publish");
    setMessage("");
    try {
      const response = await fetch("/api/mother/menu/publish", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not publish your menu.");
      setMessage("Weekly menu published. Customers in your city can now order.");
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not publish your menu.");
    } finally {
      setBusyId("");
    }
  }

  const [cancelOrder,setCancelOrder]=useState<MotherOrder|null>(null);
  async function updateOrder(order: MotherOrder, status: string, reason?:string,note?:string) {
    if(status==="CANCELLED"&&!reason){setMessage("Choose a cancellation reason.");return;}
    setBusyId(order.id);
    setMessage("");
    try {
      const response = await fetch("/api/mother/orders/" + order.id, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status,reason,note }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update this order.");
      setMessage(greet("MOTHER_"+status));
      if(status==="CANCELLED")setCancelOrder(null);
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update this order.");
    } finally {
      setBusyId("");
    }
  }

  async function removeMenu(item: MenuItem) {
    setBusyId(item.id);
    setMessage("");
    try {
      const response = await fetch("/api/mother/menu/" + item.id, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not remove this menu item.");
      setMessage("Menu item removed from customer listings.");
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not remove this menu item.");
    } finally {
      setBusyId("");
    }
  }

  const [planning,setPlanning]=useState(false);
  const [reuse,setReuse]=useState(false);
  useEffect(()=>{
    function showLinkedEditor(){
      if(location.hash==="#repeat-dish")setReuse(true);
      else if(location.hash==="#weekly-menu")setReuse(false);
    }
    showLinkedEditor();
    window.addEventListener("hashchange",showLinkedEditor);
    return ()=>window.removeEventListener("hashchange",showLinkedEditor);
  },[]);
  const [newDate,setNewDate]=useState("");
  const localToday = indiaDate(new Date());
  const visibleMenus=workspace?.menus.filter(item=>allDates||item.serviceDate===menuDate)??[];
  function editMeal(item:MenuItem){setReuse(false);setMealSave(null);setPriceDraft(null);setEditing(item);window.setTimeout(()=>{document.getElementById("weekly-menu")?.scrollIntoView({block:"start"});document.querySelector<HTMLInputElement>(".mother-menu-editor input[name=name]")?.focus({preventScroll:true});},0);}
  function addMeal(special:boolean,date=localToday){setReuse(false);setMealSave(null);setNewDate(date);setPriceDraft(null);setEditing(null);setNewSpecial(special);setNewMealVersion(v=>v+1);window.setTimeout(()=>{document.getElementById("weekly-menu")?.scrollIntoView({block:"start"});document.querySelector<HTMLInputElement>(".mother-menu-editor input[name=name]")?.focus({preventScroll:true});},0);}
  if (loading) return <WorkspaceState kind="loading" title="Loading your kitchen workspace…"/>;
  if (!workspace) return <WorkspaceState kind="error" title="Your kitchen workspace could not load." description={problem} onRetry={refresh}/>;

  const todayMeals=workspace.menus.filter(m=>m.serviceDate===localToday);
  const tomorrow=new Date(Date.parse(localToday)+86400000).toISOString().slice(0,10);
  const toPrepare=workspace.orders.filter(o=>["CONFIRMED","PREPARING","DELIVERY_ASSIGNED"].includes(o.status)&&(o.cod||o.paymentStatus==="CAPTURED")&&indiaDate(new Date(o.scheduledFor))===localToday).reduce((n,o)=>n+o.quantity,0);
  const byDate = new Map<string,MotherOrder[]>();
  const priority:Record<string,number> = {ORDER_PLACED:0,CONFIRMED:1,PREPARING:2,DELIVERY_ASSIGNED:3,READY_FOR_PICKUP:4};
  for (const order of [...workspace.orders].sort((a,b)=>(priority[a.status]??5)-(priority[b.status]??5)||a.scheduledFor.localeCompare(b.scheduledFor))) {
    const date = indiaDate(new Date(order.scheduledFor));
    const day = byDate.get(date);
    if (day) day.push(order);
    else byDate.set(date,[order]);
  }
  const deliveryDays = [...byDate.entries()].sort(([a],[b])=>a.localeCompare(b));
  return <div className="mother-workspace">    {message && <p className="workspace-message" role="status"><UiText text={message}/></p>}
    {problem && <p className="workspace-message is-error" role="alert"><UiText text={problem}/></p>}
    {!workspace.kitchen.approved&&<aside className="mother-approval-banner"><strong><UiText text="Waiting for Paustik approval"/></strong><span><UiText text="You can add meals and products as drafts while we review your kitchen."/></span><Link href="/mother/quality"><UiText text="View application status"/> →</Link></aside>}
    {(!workspace.kitchen.hasLocation || workspace.menus.length===0 || !workspace.kitchen.hasFssai) && <section className="dashboard-card">
      <h2><UiText text="Set up your kitchen"/></h2>
      <p>{workspace.kitchen.name} · <UiText text={workspace.kitchen.approved?"Approved":"Application under review"}/></p>
      <div className="workspace-form-actions">
        {!workspace.kitchen.hasLocation && <button type="button" className="button" disabled={!!busyId} onClick={pinKitchen}><UiText text="Add your kitchen pickup pin"/></button>}
        {!workspace.kitchen.hasFssai && <Link className="button button-quiet" href="/mother/quality"><UiText text="Photos, FSSAI & inspections →"/></Link>}
        <button type="button" className="button button-quiet" onClick={()=>addMeal(false)}><UiText text="Add a meal"/></button>
      </div>
    </section>}
    <MotherLicenceReminder kitchenId={workspace.kitchen.id} hasFssai={workspace.kitchen.hasFssai} fssaiReview={workspace.kitchen.fssaiReview}/>
        <section className="kitchen-today">
      <header className="kitchen-overview-heading">
        <div><h1>{workspace.kitchen.name}</h1><p>{dateLabel(localToday)} · Paustik Kitchen</p></div>
        <ManualRefreshButton refresh={async()=>{await refresh();router.refresh();}}/>
      </header>
      <div className="kitchen-overview-grid">
      <div className="kitchen-overview-column">
      <div className="kitchen-focus">
        <small><UiText text="Today’s kitchen"/></small>
        <strong>{toPrepare ? <>{toPrepare} <UiText text={toPrepare===1?"meal to prepare":"meals to prepare"}/></> : <UiText text="No meals waiting for prep"/>}</strong>
        <a href="#incoming-orders"><UiText text="View open orders"/> · {workspace.orders.length}<span>→</span></a>
      </div>
      <PartnerWorkHighlights role="MOTHER" highlights={kitchenWorkHighlights(workspace.orders)}/>
      </div>
      <div className="kitchen-menu-column">
      <div className="kitchen-label"><h2><UiText text="Today’s menu"/></h2><a href="#scheduled-menu"><UiText text="Edit menu"/></a></div>
      {todayMeals.length ? <div className="glass-dishes">{todayMeals.map(item=><button key={item.id} type="button" onClick={()=>editMeal(item)}>
        <MealCatalogPhoto tier={item.tier} name={item.name}/><span><strong>{item.name}</strong><small>₹{item.price} · {item.deliveryTime} · {item.isPublished&&item.isAvailable?<>{item.servings} <UiText text="left"/></>:<UiText text="Not live"/>}</small></span><span>›</span>
      </button>)}</div>:<p><UiText text="No meals scheduled for today. Add a meal or reuse a saved dish."/></p>}
      </div>
      </div>
      <button type="button" className="plan-toggle" aria-expanded={planning} onClick={()=>setPlanning(v=>!v)}><UiText text={planning?"Close planner":"Plan tomorrow’s menu"}/><span>{planning?"−":"→"}</span></button>
      {planning&&<Tomorrow key={localToday} tomorrow={tomorrow} todayMeals={todayMeals} menus={workspace.menus} refresh={refresh} add={()=>addMeal(false,tomorrow)}/>}
      <details className="dashboard-card week-preview" id="lunch-preview">
        <summary><UiText text="Preview a seven-day lunch menu"/></summary>
        <p><UiText text="Example only. Nothing here is published or available to order."/></p>
        {[
          ["Dalma, rice and saga bhaja","Egg curry, rice and salad"],
          ["Paneer bhurji with roti","Chicken curry with rice"],
          ["Chana masala with jeera rice","Fish curry with rice"],
          ["Vegetable khichdi with curd","Egg bhurji with roti"],
          ["Rajma chawal with salad","Chicken pulao with raita"],
          ["Palak paneer with roti","Fish besara with rice"],
          ["Mushroom masala with rice","Chicken kasha with roti"]
        ].map(([veg,other],index)=>{
          const day=new Date(Date.parse(tomorrow)+index*86400000).toISOString().slice(0,10);
          return <article key={day}><strong>{dateLabel(day)} · 12:30 IST</strong>
            <p><UiText text="Vegetarian"/> · {veg}</p><p><UiText text="Non-vegetarian"/> · {other}</p></article>;
        })}
      </details>
      <div className="kitchen-links service-shortcuts">
        <button className="service-meal pk-buy" type="button" onClick={()=>addMeal(true)}><OrderChoice publish/></button>
        <button className="service-weekly pk-plan-choice" type="button" onClick={()=>addMeal(false)}><OrderChoice plan publish/></button>
        <a className="service-weekly pk-plan-choice" href="#repeat-dish" onClick={()=>setReuse(true)}><UiText text="Reuse a saved dish"/></a>



        <Link className="service-market pk-product-add" href="/mother/marketplace?add=product#product-editor"><AppIcon name="shop"/><UiText text="Add homemade product"/></Link>
        <Link className="service-help" href="/help"><AppIcon name="help"/><UiText text="Help & support"/></Link>
      </div>
    </section>
    
      <article className="dashboard-card mother-orders-panel">
        <div className="workspace-section-heading"><h2 id="incoming-orders" tabIndex={-1}><UiText text={orderCount===1?"You have 1 incoming order":orderCount?"You have {count} incoming orders":"Incoming orders"} values={{count:orderCount}}/></h2></div>
        {deliveryDays.length ? <div className="kitchen-order-days">{deliveryDays.map(([date,orders]) => <details open={deliveryDays.length===1} className="kitchen-order-day" name="kitchen-order-day" key={date}>
          <summary><span className="kitchen-order-day-title"><UiDate value={orders[0].scheduledFor} dateOnly/></span><span className="customer-count"><UiText text={orders.length===1?"1 order":"{count} orders"} values={{count:orders.length}}/></span><span className="kitchen-order-chevron" aria-hidden="true">›</span></summary>
          <div className="workspace-record-list">{orders.map(order => <article key={order.id} id={"order-"+order.id}>
          <div className="workspace-record-head"><strong>{order.customer}{order.cod&&<> · <UiText text="Pay on delivery (UPI)"/></>}</strong><span className={"customer-status customer-status-" + order.status.toLowerCase()}><UiText text={order.status.toLowerCase().replaceAll("_", " ")}/></span></div>
          <p>{order.items.join(", ")}</p><small>{new Intl.DateTimeFormat(locale, { timeStyle:"short", timeZone:"Asia/Kolkata" }).format(new Date(order.scheduledFor))} IST · {money(order.total,"INR")}</small>
          {order.status === "DELIVERY_ASSIGNED" && <><KitchenPickupCode orderId={order.id}/><PickupLiveRoute orderId={order.id}/></>}
          <OrderCalls role="MOTHER" key={"calls-"+order.id+order.status} orderId={order.id} status={order.status}/>
          <details><summary><UiText text="Order details"/></summary><small>{order.orderNumber}</small><OrderMilestonesPanel status={order.status}/></details>{["PREPARING","READY_FOR_PICKUP","DELIVERY_ASSIGNED","PICKED_UP","OUT_FOR_DELIVERY"].includes(order.status)&&<OrderPhotos key={order.id+order.status} orderId={order.id} writable initiallyOpen={["PREPARING","READY_FOR_PICKUP","DELIVERY_ASSIGNED"].includes(order.status)}/>}
          <div className="workspace-record-actions">
            {order.status === "ORDER_PLACED" && <><SlideAction label="Accept order" onConfirm={()=>void updateOrder(order,"CONFIRMED")} disabled={busyId===order.id}/><SlideAction label="Decline" reverse onConfirm={()=>setCancelOrder(order)} disabled={busyId===order.id}/></>}
            {order.status === "CONFIRMED" && <>{!order.cod && order.paymentStatus!=="CAPTURED" ? <span><UiText text="Awaiting payment before cooking"/></span> : <SlideAction label="Start cooking" onConfirm={() => void updateOrder(order, "PREPARING")} disabled={busyId === order.id}/>}<SlideAction label="Cancel" reverse onConfirm={()=>setCancelOrder(order)} disabled={busyId === order.id}/></>}
            {["READY_FOR_PICKUP","DELIVERY_ASSIGNED"].includes(order.status)&&<SlideAction label="Cancel order" reverse disabled={busyId===order.id} onConfirm={()=>setCancelOrder(order)}/>}{order.status === "PREPARING" && <><SlideAction label="Ready for courier" onConfirm={()=>void updateOrder(order,"READY_FOR_PICKUP")} disabled={busyId===order.id}/><SlideAction label="Cancel" reverse onConfirm={()=>setCancelOrder(order)} disabled={busyId===order.id}/></>}
            {order.status === "READY_FOR_PICKUP" && <span><UiText text="Waiting for an approved courier to claim."/></span>}
            {order.status === "DELIVERY_ASSIGNED" && <span><UiText text="Courier accepted this delivery."/></span>}
            {order.status === "PICKED_UP" && <span><UiText text="Courier picked up this order."/></span>}
            {order.status === "OUT_FOR_DELIVERY" && <span><UiText text="Courier is on the way to the customer."/></span>}
          </div>
          {cancelOrder?.id===order.id&&<CancellationForm orderNumber={order.orderNumber} kitchen busy={busyId===order.id} description="Choose a reason for cancelling this meal. Eligible paid value will return to the customer." onClose={()=>setCancelOrder(null)} onConfirm={(reason,note)=>void updateOrder(order,"CANCELLED",reason,note)}/>}
        </article>)}</div></details>)}</div> : <div className="customer-empty-state"><strong><UiText text="No open orders yet"/></strong><span><UiText text="New customer orders will appear here for you to accept and prepare."/></span></div>}
      </article>
    <PartnerIncomePanel role="MOTHER" compact/>
    <section className="mother-work-grid" id="mother-orders">
      <article className="dashboard-card mother-menu-editor">
        <div className="workspace-section-heading">
          <div><h2 id="weekly-menu"><UiText text={reuse?"Schedule saved dish":editing ? "Update meal" : "Add a meal"}/></h2></div>
          {workspace.menus.some(item=>!item.isPublished)&&<button className="button button-small button-quiet" type="button" onClick={publishDrafts}
            disabled={busyId==="publish" || !workspace.kitchen.approved || !workspace.kitchen.hasLocation || !workspace.kitchen.acceptingOrders}>
            <UiText text={busyId==="publish" ? "Publishing…" : "Publish saved drafts"}/>
          </button>}
        </div>
        <p className="mother-menu-publish-note"><UiText text={!workspace.kitchen.approved ? "Drafts only · Kitchen approval pending"
          : !workspace.kitchen.hasLocation ? "Drafts only · Add your kitchen pickup pin"
          : !workspace.kitchen.acceptingOrders ? "Drafts only · Kitchen is not accepting orders"
          : "Ready to publish · Customers can order after you save"}/></p>
        <div id="repeat-dish" className="pk-editor-choice" role="group" aria-labelledby="weekly-menu">
          <button type="button" aria-pressed={!reuse} aria-controls="pk-create" onClick={()=>{setReuse(false);if(location.hash==="#repeat-dish")history.replaceState(history.state,"","#weekly-menu");}}><UiText text={editing?"Update meal":"Add a meal"}/></button>
          <button type="button" aria-pressed={reuse} aria-controls="pk-reuse" onClick={()=>{setReuse(true);history.replaceState(history.state,"","#repeat-dish");}}><UiText text="Reuse a saved dish"/></button>
        </div>
        <div id="pk-reuse" hidden={!reuse}><SavedMealScheduler onSaved={refresh} revision={workspace.menus.length}/></div>
        <div id="pk-create" hidden={reuse}>
        {editing&&<p className="mother-gate-note"><strong>{editing.serviceDate} · </strong><UiText text="Dish details apply to its scheduled dates. Servings and time apply to this date."/></p>}
        <form className="workspace-form mother-simple-menu-form" key={editing?.id || "new-meal-"+newMealVersion} onSubmit={saveMenu}>
          <h3><UiText text="1. Meal and price"/></h3>
          <label><UiText text="Meal type"/><select name="mealPeriod" defaultValue={editing?.mealPeriod??"LUNCH"} onChange={e=>{
            const time=e.currentTarget.form?.elements.namedItem("deliveryTime");
            const period=e.currentTarget.value;
            suggestMealPrice(e.currentTarget.form);
            if(time instanceof HTMLInputElement && !slotAllowed(period,time.value)) time.value=period==="BREAKFAST"?"08:30":period==="DINNER"?"19:00":"12:30";
          }}><option value="BREAKFAST"><UiText text="Good morning · Breakfast"/></option><option value="LUNCH"><UiText text="Good afternoon · Lunch"/></option><option value="DINNER"><UiText text="Good evening · Dinner"/></option></select></label>
          <MealNameField initial={editing?.name} onTier={suggestMealPrice}/>
          <label><UiText text="Meal description"/><textarea name="description" required minLength={3} maxLength={800} rows={2} defaultValue={editing?.description||[editing?.components.join(", "),editing?.ingredients?.length?"Ingredients: "+editing.ingredients.join(", "):"",editing?.allergens?.length?"Allergens: "+editing.allergens.join(", "):""].filter(Boolean).join(". ")}/><small><UiText text="Describe the food. Include ingredients or allergy information here if needed."/></small></label>
          <div className="workspace-form-row"><label><UiText text="Dish category"/><select name="tier" defaultValue={editing?.tier??"BASE"} onChange={e=>{e.currentTarget.dataset.manual="true";suggestMealPrice(e.currentTarget.form);}}>{Object.entries(MEAL_PRICE_TIERS).map(([value,rule])=><option value={value} key={value}><UiText text={rule.label}/></option>)}</select></label>
          <label>{editing&&!editing.deliveryIncluded?<UiText text="Price (₹)"/>:menuLang==="hi"?"डिलीवरी से पहले राशि (₹)":menuLang==="or"?"ଡେଲିଭରି ପୂର୍ବରୁ ରାଶି (₹)":"Kitchen amount before delivery (₹)"}<input onChange={e=>{e.target.dataset.edited="true";setPriceDraft(Number(e.target.value));}} name="price" type="number" min={1} step="1" required defaultValue={editing?.price??69}/></label></div>
          <label className="special-meal-choice"><input name="oneTimeOnly" type="checkbox" defaultChecked={editing?.oneTimeOnly??newSpecial}/><UiText text="One-day special · reserve servings for single orders"/></label>
          <h3><UiText text="2. Date and servings"/></h3>
          <div className="workspace-form-row"><label><UiText text="Servings available"/><input name="servings" type="number" min={1} max={200} required defaultValue={editing?.servings??10}/></label><label><UiText text="Serving date"/><input name="serviceDate" type="date" min={localToday} required defaultValue={editing?.serviceDate??(newDate||localToday)} disabled={Boolean(editing)}/></label><label><UiText text="Delivery time (India)"/><input name="deliveryTime" type="time" min="06:00" max="21:00" required defaultValue={editing?.deliveryTime??"12:30"}/></label></div>
          <div className="workspace-form-actions"><button className="button button-warm" type="submit" disabled={busyId==="menu"}><UiText text={busyId==="menu"?"Saving…":editing?"Save changes":workspace.kitchen.approved&&workspace.kitchen.hasLocation&&workspace.kitchen.acceptingOrders?"Save and publish meal":"Save draft"}/></button>{editing&&<button className="button button-quiet" type="button" onClick={()=>{setPriceDraft(null);setEditing(null)}}><UiText text="Cancel edit"/></button>}</div>
          {mealSave&&<p className="mother-menu-result" role={mealSave.error?"alert":"status"}><UiText text={mealSave.text}/>{!mealSave.error&&<> <a href="#scheduled-menu"><UiText text="See scheduled meals"/> →</a></>}</p>}
          <details className="pk-price-guide">
            <summary><UiText text="Pricing & delivery fees"/></summary>
            <small>{menuLang==="hi"?"आपका प्लेटफ़ॉर्म शुल्क ₹2 + 5% प्रति ऑर्डर है।":menuLang==="or"?"ଆପଣଙ୍କ ପ୍ଲାଟଫର୍ମ ଶୁଳ୍କ ପ୍ରତି ଅର୍ଡରରେ ₹2 + 5%।":"Kitchen platform fee · ₹2 + 5% per order, plus any existing commission."}</small>
            {(!editing||editing.deliveryIncluded)&&<small>{menuLang==="hi"?"5% ग्राहक शुल्क सहित, डिलीवरी से पहले":menuLang==="or"?"5% ଗ୍ରାହକ ଶୁଳ୍କ ସହ, ଡେଲିଭରି ପୂର୍ବରୁ":"Menu price with 5% customer fee, before delivery"} · ₹{mealUnit({price:Math.max(1,priceDraft??editing?.price??69)})}</small>}<small>{menuLang==="hi"?"हर डिलीवरी का आधा खर्च आपका है।":menuLang==="or"?"ପ୍ରତି ଡେଲିଭରିର ଅଧା ଖର୍ଚ୍ଚ ଆପଣଙ୍କର।":"Your delivery share starts at ₹14.50 per order. Confirmed group savings reduce it."}</small><small><UiText text="Breakfast starts at ₹50. Veg lunch and dinner start at ₹49 (₹69 suggested). Non-veg starts at ₹89."/></small>
          </details>
          <p className="mother-menu-support"><UiText text="Timing or delivery problem?"/> <Link href="/help"><UiText text="Help & support"/> →</Link></p>
        </form>
        </div>
      </article>


    </section>

    <section className="dashboard-card mother-menu-list">
      <div className="workspace-section-heading"><div><span className="eyebrow"><UiText text="Your kitchen"/></span><h2 id="scheduled-menu"><UiText text="Scheduled meals"/></h2></div><span className="customer-count">{visibleMenus.length}</span></div>
      <div className="mother-menu-date-controls"><label><UiText text="Serving date"/><input type="date" value={menuDate} onChange={e=>{setMenuDate(e.target.value);setAllDates(false);}}/></label><button type="button" aria-pressed={allDates} onClick={()=>setAllDates(v=>!v)}><UiText text={allDates?"Show selected day":"Show all scheduled dates"}/></button></div>
      {visibleMenus.length ? <div className="workspace-menu-list scheduled-meal-list">{visibleMenus.map((item) => <article className={item.oneTimeOnly?"pk-once-row":"pk-plan-row"} key={item.id}>
        <details className="scheduled-meal-row">
          <summary><MealCatalogPhoto tier={item.tier} name={item.name}/>
            <span><strong><UiText text={item.name}/></strong><small><b className="pk-price">{money(item.price,"INR")}</b> · {item.deliveryTime} · {item.servings} <UiText text="left"/></small><small>{dateLabel(item.serviceDate)} · <UiText text={item.oneTimeOnly?"One-day special":item.mealPeriod??"LUNCH"}/> · <UiText text={!item.isPublished?"Draft":!workspace.kitchen.acceptingOrders||!item.isAvailable?"Unavailable":item.servings<=0?"Sold out":"Live"}/></small></span>
            <b className="scheduled-meal-arrow" aria-hidden="true">›</b>
          </summary>
          <div className="workspace-record-actions pk-menu-tools"><button type="button" onClick={()=>editMeal(item)}><UiText text="Edit"/></button><button type="button" onClick={()=>removeMenu(item)} disabled={busyId===item.id}><UiText text="Remove"/></button></div>
        </details>
      </article>)}</div> : <div className="customer-empty-state"><strong><UiText text="Your menu is empty"/></strong><span><UiText text="Add a meal and choose its date, servings and price to build the weekly menu."/></span></div>}
    </section>
    <details className="dashboard-card mother-kitchen-settings" open={!workspace.kitchen.approved||!workspace.kitchen.hasLocation}><summary><UiText text="Kitchen settings, approval & other tools"/></summary><section className="mother-summary-grid" id="kitchen-summary" aria-label="Kitchen status">
      <article><span><UiText text="Kitchen"/></span><strong>{workspace.kitchen.name}</strong><small><UiText text={workspace.kitchen.approved ? "Kitchen account approved" : "Waiting for Paustik approval"}/></small><Link href="/mother/quality"><UiText text="Check FSSAI & inspection status"/> →</Link></article>
      <article><span><UiText text="Menu items"/></span><strong>{workspace.menus.filter((item) => item.isPublished && item.isAvailable).length}</strong><small><UiText text="Live and available to customers"/></small></article>
      
    </section>

    <WeeklyCookingSetting minutes={workspace.kitchen.weeklyCookingLeadMinutes}/>
    <section className="mother-location-panel">
      <div><span className="eyebrow"><UiText text="Kitchen location"/></span><h2><UiText text={workspace.kitchen.hasLocation ? "Kitchen pin saved" : "Add your kitchen pickup pin"}/></h2><p><UiText text="Customers within 25 km can order when delivery is available. Use your pickup code for handover; GPS is optional."/></p><label className="mother-radius-setting"><UiText text="Customer delivery area"/><select value={marketplaceRadiusKm} onChange={(event) => setMarketplaceRadiusKm(Number(event.target.value))}>{[25].map((radius) => <option key={radius} value={radius}>{radius} <UiText text="km"/></option>)}</select></label></div>
      <button className="button button-small" type="button" onClick={pinKitchen} disabled={busyId === "location"}><UiText text={busyId === "location" ? "Waiting for GPS…" : workspace.kitchen.hasLocation ? "Refresh kitchen pin" : "Use this device location"}/></button>
    </section><nav className="mother-shortcuts" aria-label="Kitchen tools"><a href="#weekly-menu" onClick={()=>setReuse(false)}><UiText text="Add / update meals ↓"/></a><Link href="/mother/marketplace#product-requests"><UiText text="Product requests →"/></Link><Link href="/mother/marketplace"><UiText text="Sell homemade products →"/></Link><Link href="/mother/bulk"><UiText text="Bulk bookings →"/></Link><Link href="/mother/quality"><UiText text="Photos, FSSAI & inspections →"/></Link><Link href="/mother-guide"><UiText text="Start your Mother Kitchen"/> →</Link></nav></details>
  </div>;
}

function WeeklyCookingSetting({ minutes }: { minutes: number }) {
  const [current, setCurrent] = useState(minutes);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const input = new FormData(event.currentTarget).get("weeklyCookingLead");
      const response = await fetch("/api/mother/menu", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weeklyCookingLeadMinutes: Number(input) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setCurrent(result.weeklyCookingLeadMinutes);
      setMessage("Weekly cooking time saved.");
    } catch {
      setMessage("Could not save the cooking time. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return <form className="mother-location-panel" onSubmit={save}>
    <div>
      <label className="mother-radius-setting"><UiText text="Weekly cooking start · minutes before delivery"/>
        <input name="weeklyCookingLead" type="number" min={0} max={360} step={1} required defaultValue={current}/>
      </label>
      <small><UiText text="New weekly plans close for payment four hours before cooking."/></small>
      {message && <p role="status"><UiText text={message}/></p>}
    </div>
    <button className="button button-small" disabled={busy}><UiText text={busy ? "Saving…" : "Save cooking time"}/></button>
  </form>;
}

function Tomorrow({tomorrow,todayMeals,menus,refresh,add}:{tomorrow:string;todayMeals:MenuItem[];menus:MenuItem[];refresh:()=>Promise<void>;add:()=>void}){
 const [days,setDays]=useState(1);
 const [counts,setCounts]=useState<Record<string,number>>({});
 const [review,setReview]=useState("");
 const [saving,setSaving]=useState(false);
 const [feedback,setFeedback]=useState<string[]>([]);
 const dates=Array.from({length:days},(_,i)=>new Date(Date.parse(tomorrow)+86400000*i).toISOString().slice(0,10));
 const rows=todayMeals.map(m=>({m,qty:counts[m.id]??Math.max(1,m.servings),exists:menus.some(n=>n.mealId===m.mealId&&n.mealPeriod===m.mealPeriod&&dates.includes(n.serviceDate))}));
 const selected=rows.filter(r=>!r.exists&&r.qty>0);
 const signature=JSON.stringify([dates,selected]);
 const reviewing=review===signature;
 async function save(){
  if(!reviewing||saving||!selected.length)return;
  setSaving(true);setFeedback([]);
  const report:string[]=[];
  try{
   for(const {m,qty} of selected){
    try{
     const r=await fetch("/api/mother/menu/repeat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mealId:m.mealId,start:tomorrow,days,servings:qty,mealPeriod:m.mealPeriod,deliveryTime:m.deliveryTime})});
     const data=await r.json();
     report.push(m.name+" — "+(r.ok?data.message:data.error||"Could not schedule this dish."));
    }catch{report.push(m.name+" — Could not confirm. Check scheduled meals before retrying.");}
   }
   await refresh();
  }finally{setFeedback(report);setSaving(false);setReview("");}
 }
 return <section className="plan-glass">
   <div className="kitchen-label"><h2><UiText text="Plan tomorrow"/></h2><button type="button" disabled={saving} onClick={add}>+ <UiText text="Add a meal"/></button></div>
   <p>{dateLabel(tomorrow)}{days>1?" – "+dateLabel(dates[days-1]):""}</p>
   <p><UiText text={rows.length?"Start with today’s dishes. Check portions per day. Set zero to skip a dish.":"Add a meal or choose a saved dish below."}/></p>
   {rows.map(({m,qty,exists})=><div className="portion-line" key={m.id}>
    <MealCatalogPhoto tier={m.tier} name={m.name}/><span><strong>{m.name}</strong><small>₹{m.price} · {m.deliveryTime}</small></span>
    {exists?<small><UiText text="Date already booked · skipped"/></small>:<div className="portion-step">
     {[-1,1].map(n=><button type="button" key={n} aria-label={(n<0?"Decrease ":"Increase ")+m.name} disabled={saving||reviewing||(n<0?qty<=0:qty>=200)} onClick={()=>setCounts({...counts,[m.id]:qty+n})}>{n<0?"−":"+"}</button>)}<output>{qty}</output></div>}
   </div>)}
   {!!rows.length&&<><div className="plan-duration"><label htmlFor="plan-days"><UiText text="Repeat for more days"/></label> <select id="plan-days" disabled={saving||reviewing} value={days} onChange={e=>setDays(Number(e.target.value))}>{[1,2,3,4,5,6,7].map(n=><option key={n} value={n}>{n}</option>)}</select>
   <p aria-live="polite">{selected.reduce((a,r)=>a+r.qty,0)*days} <UiText text="portions in total"/> · {days} <UiText text={days===1?"day":"days"}/></p></div>
   {reviewing&&<><p><UiText text="Eligible dishes will go live immediately. Other dishes save as drafts. Existing bookings and stock stay unchanged."/></p><button type="button" disabled={saving} onClick={()=>setReview("")}><UiText text="Edit portions"/></button></>}
   <button className="plan-save" disabled={saving||!selected.length} type="button" onClick={()=>reviewing?void save():setReview(signature)}><UiText text={saving?"Saving…":reviewing?"Confirm schedule":"Review menu"}/></button></>}
   <a href="#scheduled-menu"><UiText text="Scheduled meals"/> →</a>
   <a href="#repeat-dish"><UiText text="Reuse a saved dish"/> →</a>
   <div role="status">{feedback.map((msg,i)=><p key={i}>{msg}</p>)}</div>
 </section>;
}
