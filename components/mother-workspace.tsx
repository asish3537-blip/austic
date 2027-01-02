"use client";
import {PartnerOrderBrowser,type WorkView} from "./partner-order-browser";
import {OrderBadge} from "./order-browse";
import {matchesPartnerPayment,type PartnerPayment as PaymentFilter} from "./partner-order-browser";
import {scheduled} from "@/lib/kitchen-preflight";
import {kitchenOrderStage,kitchenStages,kitchenStageLabels,sortKitchenOrders,KITCHEN_ORDER_PAGE_SIZE,KITCHEN_ORDER_MAX,type KitchenWorkStage} from "@/lib/mother-work-queue";
import {KitchenDeliveryManagement} from "@/components/kitchen-delivery-management";
import {KitchenGuide} from "./kitchen-guide";
import "@/components/order-choice.css";
import {mealSuggestions} from "../lib/meal-suggestions";
import {MealRequests} from "./meal-requests";
import {ActionRequestQueue,type ActionRequest} from "./action-request-queue";
import {useIncomingRefresh} from "./delivery-chime";
import {MotherDemand,DemandStats,DemandDishes,type Demand} from "./mother-demand";
import {demandTotal} from "@/lib/tomorrow-demand";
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
import {subscriptionDayCount,SUBSCRIPTION_PRESETS} from "@/lib/subscription-availability";
import {weeklyMealSchedule,weeklyPaymentExpired} from "@/lib/weekly-meal-schedule";
import {mealDeliveryInstant} from "@/lib/marketplace-rules";
import {WeeklyMenuRepeat} from "@/components/weekly-menu-repeat";
import {SavedMealScheduler} from "@/components/saved-meal-scheduler";
import {MotherLicenceReminder} from "@/components/mother-dashboard-welcome";
import {OrderMilestonesPanel} from "@/components/order-milestones";
import {WorkspaceState} from "@/components/workspace-state";
import {OrderPhotos} from "@/components/order-photos";

import {menuPrice} from "@/lib/menu-price";
import { UiDate, UiText,useUiLanguage } from "@/components/ui-language";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

type MenuItem = {deliveryIncluded?:boolean; ingredients?:string[]; allergens?:string[]; oneTimeOnly?:boolean; mealPeriod?:string; id: string; mealId: string; name: string; description: string | null; category: string; tier: string; components: string[]; deliveryTime: string; price: number; serviceDate: string; servings: number; releasedSingleServings?:number; isAvailable: boolean; isPublished: boolean };
type KitchenInfo = { ownFleet?:boolean; deliveryFeePaise?:number|null; deliveryPerKmPaise?:number|null; weeklyCookingLeadMinutes:number; id:string; name: string; approved: boolean; acceptingOrders: boolean; hasLocation: boolean; marketplaceRadiusKm: number; hasFssai:boolean; fssaiReview:string|null };
type MotherOrder = { deliveryArea?:string; ownFleet?:boolean; canRequestDelivery?:boolean; deliveryOfferUntil?:string|null; paymentStatus:string; reservationExpired?:boolean; weeklyPaymentDueAt:string|null; cod?:boolean; quantity:number; id: string; orderNumber: string; status: string; customer: string; items: string[]; total: number; scheduledFor: string; deliveryStatus: string | null };
type Workspace = { hasMoreOrders?:boolean; tomorrowDemand?:Demand; upcomingDemand?:({date:string}&Demand)[]; kitchen: KitchenInfo; menus: MenuItem[]; orders: MotherOrder[]; earningsRecorded: number; currency: string };

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value + "T00:00:00.000Z"));
}

function money(value: number, currency: string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: currency.trim(), maximumFractionDigits: 0 }).format(value);
}

function MealNameField({initial,onTier}:{initial?:string;onTier:(form:HTMLFormElement)=>void}) {
  const [query,setQuery]=useState("");
  const [period,setPeriod]=useState("");
  const {language}=useUiLanguage();
  const [showIdeas,setShowIdeas]=useState(false);
  const options=showIdeas&&!query.trim()? (period==="BREAKFAST"?["bread","veg","paneer"]:["dal","roti","paneer"]).flatMap(q=>mealSuggestions(q,period).slice(0,1)):mealSuggestions(query,period);
  const ideaLabel=language==="hi"?"सुझाव चुनें और सामग्री व कीमत जाँचें":language==="or"?"ପରାମର୍ଶ ବାଛି ସାମଗ୍ରୀ ଓ ଦାମ ଯାଞ୍ଚ କରନ୍ତୁ":"Choose a suggestion, then check ingredients and price";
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
    setShowIdeas(false);setQuery("");
  }
  return <div style={{display:"grid",gap:8}}>
    <label><UiText text="Meal name"/><input name="name" required minLength={3} maxLength={90}
      onFocus={e=>{setShowIdeas(!e.currentTarget.value.trim());setPeriod(String(e.currentTarget.form?.querySelector<HTMLSelectElement>('[name="mealPeriod"]')?.value??""))}} defaultValue={initial??""} autoComplete="off" placeholder="Dalma, bhindi, sandwich…"
      onChange={e=>{
        const value=e.currentTarget.value;
        const period=String(e.currentTarget.form?.querySelector<HTMLSelectElement>('[name="mealPeriod"]')?.value??"");
        setPeriod(period);
        const exact=mealSuggestions(value,period).find(([name])=>name.toLowerCase()===value.trim().toLowerCase());
        if(exact)choose(e.currentTarget,exact);
        else {setShowIdeas(true);setQuery(value);}
      }}/></label>
    {options.length>0&&<div style={{display:"flex",gap:8,flexWrap:"wrap"}} aria-label={ideaLabel} role="group"><small style={{width:"100%"}}>{ideaLabel}</small>
      {options.map(option=><button type="button" key={option[0]} style={{minHeight:44,height:"auto",whiteSpace:"normal",overflowWrap:"anywhere",maxWidth:"100%"}} className="button button-quiet"
        onClick={e=>{
          const field=e.currentTarget.form?.elements.namedItem("name");
          if(field instanceof HTMLInputElement){choose(field,option);field.focus();}
        }}>{option[0]} · <UiText text={MEAL_PRICE_TIERS[option[2]].label}/></button>)}
    </div>}
  </div>;
}

export function MotherWorkspace({name=""}:{name?:string}={}) {
  const greet=useOrderGreeting();
  const router=useRouter();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [workView,setWorkView]=useState<WorkView>("active");
  const [paymentView,setPaymentView]=useState<PaymentFilter>("all");
  usePartnerOrdersAnchor("MOTHER",!loading&&!!workspace);
  const [problem, setProblem] = useState("");
  const [message, setMessage] = useState("");
  const {language:menuLang,locale}=useUiLanguage();
  const openedOrderAnchor = useRef("");
  const [workStage,setWorkStage]=useState<KitchenWorkStage|"all">("all");
  const [orderLimit,setOrderLimit]=useState(KITCHEN_ORDER_PAGE_SIZE);
  const [openOrder,setOpenOrder]=useState<string|null>(null);
  const [loadingMore,setLoadingMore]=useState(false);
  const orderLock=useRef(false);
  const refreshSequence=useRef(0);
  const orderCount = workspace?.orders.length ?? 0;
  useEffect(()=>{
    function openLinkedOrder() {
      const id = window.location.hash.slice(1);
      if (!id.startsWith("order-")) { openedOrderAnchor.current=""; return; }
      if (openedOrderAnchor.current===id) return;
      setWorkView("active");setPaymentView("all");setWorkStage("all");
      const row = document.getElementById(id);
      const group = row?.closest<HTMLDetailsElement>("details.kitchen-order-day");
      if (!group || !row || workView!=="active" || paymentView!=="all") return;
      openedOrderAnchor.current=id;
      group.open=true;
      row.scrollIntoView({block:"start"});
    }
    openLinkedOrder();
    window.addEventListener("hashchange",openLinkedOrder);
    return ()=>window.removeEventListener("hashchange",openLinkedOrder);
  },[orderCount,workStage,workView,paymentView]);
  const [priceDraft,setPriceDraft]=useState<number|null>(null);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [newSpecial,setNewSpecial]=useState(false);
  const [newMealVersion,setNewMealVersion]=useState(0);
  const [busyId, setBusyId] = useState("");
  const [menuDate,setMenuDate]=useState(()=>indiaDate(new Date()));
  const [allDates,setAllDates]=useState(false);
  const [marketplaceRadiusKm, setMarketplaceRadiusKm] = useState(25);

  const refresh = useCallback(async () => {
    const sequence=++refreshSequence.current;
    try {
      const response = await fetch("/api/mother/menu?orderLimit="+orderLimit, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load your kitchen workspace.");
      if(sequence!==refreshSequence.current)return;
      setWorkspace(data);
      setMarketplaceRadiusKm(25);
      setProblem("");
    } catch (error) {
      if(sequence===refreshSequence.current)setProblem(error instanceof Error ? error.message : "Could not load your kitchen workspace.");
    } finally {
      if(sequence===refreshSequence.current){setLoading(false);setLoadingMore(false);}
    }
  }, [orderLimit]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void refresh(); }, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  useIncomingRefresh(refresh,!busyId);

  function suggestMealPrice(form:HTMLFormElement|null) {
    if(editing||!form)return;
    const price=form.elements.namedItem("price");
    const tier=form.elements.namedItem("tier");
    const period=form.elements.namedItem("mealPeriod");
    if(!(price instanceof HTMLInputElement)||price.dataset.edited||!(tier instanceof HTMLSelectElement)||!(period instanceof HTMLSelectElement))return;
    price.value=String(suggestedKitchenPrice(period.value,tier.value));
    setPriceDraft(Number(price.value));
  }

  const menuWord=(en:string,hi:string,or:string)=>menuLang==="hi"?hi:menuLang==="or"?or:en;
  const publishLock=useRef(false);
  const [published,setPublished]=useState<{name:string;date:string;time:string;quantity:number}|null>(null);
  const [mealSave,setMealSave]=useState<{text:string;error?:boolean}|null>(null);

  const [sessionDraft,setSessionDraft]=useState<{kitchen:string;fields:FormData}|null>(null);
  const [mealStep,setMealStep]=useState(1);
  const [reviewDish,setReviewDish]=useState("");
  async function saveMenu(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(mealStep!==3)return;
    if(publishLock.current||published||busyId)return;
    publishLock.current=true;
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
      if(!editing&&sessionDraft?.fields.get("name")===payload.name)setSessionDraft(null);
      if(!editing&&data.published===true){
        setPublished({name:payload.name,date:payload.serviceDate,time:deliveryTime,quantity:payload.servings});
        window.setTimeout(()=>document.getElementById("pk-live-meal")?.focus(),0);
      }else setMealSave({text:data.message || (data.published ? "Menu item updated and visible to customers." : "Menu item saved.")});
      setMenuDate(payload.serviceDate);
      setPriceDraft(null);setMealStep(1);setEditing(null);
      formElement.reset();
      setNewMealVersion(v=>v+1);
      await refresh();
    } catch (error) {
      setMealSave({text:error instanceof Error ? error.message : "Could not save this menu item.",error:true});
    } finally {
      publishLock.current=false;setBusyId("");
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
    if(orderLock.current||busyId)return;
    orderLock.current=true;
    setBusyId(order.id);
    setMessage("");
    try {
      const response = await fetch("/api/mother/orders/" + order.id, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status,reason,note }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update this order.");
      window.dispatchEvent(new Event("paustik-kitchen-response"));
      setMessage(greet("MOTHER_"+status));
      if(status==="CANCELLED")setCancelOrder(null);
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update this order.");
    } finally {
      orderLock.current=false;setBusyId("");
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
  const [incomeOpen,setIncomeOpen]=useState(false);
  function revealKitchenSection(anchor:string) {
    if(["incoming-orders","today-orders","overdue-orders","upcoming-orders"].includes(anchor)){setWorkView("active");setPaymentView("all");}
    const target=document.getElementById(anchor);
    if(!target)return;
    for(let parent:HTMLElement|null=target;parent;parent=parent.parentElement){
      if(parent instanceof HTMLDetailsElement)parent.open=true;
    }
    if(anchor==="today-orders"||anchor==="upcoming-orders"||anchor==="overdue-orders"){
      setWorkView("active");setPaymentView("all");setWorkStage("all");
      const first=target.querySelector<HTMLDetailsElement>("details.kitchen-order-day");
      if(first)first.open=true;
    }
    if(anchor==="repeat-week"){
      target.querySelector<HTMLButtonElement>('button[aria-expanded="false"]')?.click();
    }
  }
  const [reuse,setReuse]=useState(false);
  useEffect(()=>{
    function showLinkedEditor(){
      const anchor=location.hash.slice(1);
      if(anchor==="repeat-dish")setReuse(true);
      else if(anchor==="weekly-menu")setReuse(false);
      if(anchor==="kitchen-income"||anchor==="partner-payouts")setIncomeOpen(true);
      if(anchor==="partner-payouts"){window.setTimeout(()=>{revealKitchenSection(anchor);document.getElementById(anchor)?.scrollIntoView({block:"start"});},150);}
      if(["pk-menu-guide","today-menu","weekly-menu","repeat-dish","repeat-week","scheduled-menu","mother-orders","pk-create","pk-reuse","kitchen-delivery-management","kitchen-location","kitchen-income","today-orders","upcoming-orders"].includes(anchor)){
        revealKitchenSection(anchor);
        document.getElementById(anchor)?.scrollIntoView({block:"start"});
      }
    }
    showLinkedEditor();
    window.addEventListener("hashchange",showLinkedEditor);
    return ()=>window.removeEventListener("hashchange",showLinkedEditor);
  },[loading]);
  const [newDate,setNewDate]=useState("");
  const localToday = indiaDate(new Date());
  const visibleMenus=workspace?.menus.filter(item=>allDates||item.serviceDate===menuDate)??[];
  function editMeal(item:MenuItem){setReuse(false);setPublished(null);setMealSave(null);setPriceDraft(null);setMealStep(1);setEditing(item);window.setTimeout(()=>{revealKitchenSection("weekly-menu");document.getElementById("weekly-menu")?.scrollIntoView({block:"start"});document.querySelector<HTMLInputElement>(".mother-menu-editor input[name=name]")?.focus({preventScroll:true});},0);}
  function addMeal(special:boolean,date=localToday){setReuse(false);setPublished(null);setMealSave(null);setNewDate(date);setPriceDraft(null);setMealStep(1);setEditing(null);setNewSpecial(special);setNewMealVersion(v=>v+1);window.setTimeout(()=>{revealKitchenSection("weekly-menu");document.getElementById("weekly-menu")?.scrollIntoView({block:"start"});document.querySelector<HTMLInputElement>(".mother-menu-editor input[name=name]")?.focus({preventScroll:true});},0);}
  if (loading) return <WorkspaceState kind="loading" title="Loading your kitchen workspace…"/>;
  if (!workspace) return <WorkspaceState kind="error" title="Your kitchen workspace could not load." description={problem} onRetry={refresh}/>;

  const todayMeals=workspace.menus.filter(m=>m.serviceDate===localToday);
  const tomorrow=new Date(Date.parse(localToday)+86400000).toISOString().slice(0,10);
  const todayOrders=workspace.orders.filter(o=>!["DELIVERED","CANCELLED","FAILED"].includes(o.status)&&indiaDate(new Date(o.scheduledFor))===localToday);
  const paidToday=todayOrders.filter(o=>o.paymentStatus==="CAPTURED").reduce((n,o)=>n+o.quantity,0);
  const qrToday=todayOrders.filter(o=>o.cod&&o.paymentStatus==="PENDING").reduce((n,o)=>n+o.quantity,0);
  const unpaidToday=todayOrders.filter(o=>!o.cod&&o.paymentStatus==="PENDING").reduce((n,o)=>n+o.quantity,0);
  const toPrepare=todayOrders.filter(o=>["CONFIRMED","PREPARING","DELIVERY_ASSIGNED"].includes(o.status)&&(o.cod||o.paymentStatus==="CAPTURED")).reduce((n,o)=>n+o.quantity,0);
  const byDate = new Map<string,MotherOrder[]>();
  const paymentOrders=workspace.orders.filter(o=>matchesPartnerPayment(o,paymentView));

  for (const order of sortKitchenOrders(paymentOrders)) {
    if(workStage!=="all"&&kitchenOrderStage(order)!==workStage)continue;
    const date = indiaDate(new Date(order.scheduledFor));
    const day = byDate.get(date);
    if (day) day.push(order);
    else byDate.set(date,[order]);
  }
  const deliveryDays = [...byDate.entries()].sort(([a],[b])=>a.localeCompare(b));
  const todaysOrders=deliveryDays.filter(([date])=>date===localToday);
  const overdueOrders=deliveryDays.filter(([date])=>date<localToday);
  const demandByDate=new Map((workspace.upcomingDemand??[]).map(d=>[d.date,d]));
  const upcomingDays=new Map(deliveryDays.filter(([date])=>date>localToday));
  if(workStage==="all"&&paymentView==="all")for(const [date,d] of demandByDate)if(demandTotal(d)>0&&!upcomingDays.has(date))upcomingDays.set(date,[]);
  const upcomingOrders=[...upcomingDays.entries()].sort(([a],[b])=>a.localeCompare(b));
  const firstOpenDate=overdueOrders[0]?.[0]??todaysOrders[0]?.[0];
  const todayListed=todayMeals.filter(m=>m.isPublished&&m.isAvailable&&m.servings+(m.releasedSingleServings??0)>0).length;
  const demand=workspace.tomorrowDemand;
  const tomorrowCount=workspace.menus.filter(m=>m.serviceDate===tomorrow).length;
  const operations:ActionRequest[]=workspace.orders.filter(o=>(o.cod||o.paymentStatus==="CAPTURED")&&indiaDate(new Date(o.scheduledFor))===localToday&&["ORDER_PLACED","CONFIRMED","PREPARING"].includes(o.status)).map(o=>({
   id:"kitchen:"+o.id+":"+o.status,title:o.status==="ORDER_PLACED"?"Accept order":o.status==="CONFIRMED"?"Start cooking":"Ready for courier",
   detail:o.items.join(", "),payment:{amount:new Intl.NumberFormat(locale,{style:"currency",currency:"INR"}).format(o.total),status:o.paymentStatus==="CAPTURED"?"Paid":"Unpaid"},meta:o.orderNumber+" · "+new Intl.DateTimeFormat(locale,{timeStyle:"short",timeZone:"Asia/Kolkata"}).format(new Date(o.scheduledFor))+" IST",
   actions:[{label:o.status==="ORDER_PLACED"?"Accept order":o.status==="CONFIRMED"?"Start cooking":"Ready for courier",primary:true,run:()=>void updateOrder(o,o.status==="ORDER_PLACED"?"CONFIRMED":o.status==="CONFIRMED"?"PREPARING":"READY_FOR_PICKUP")},...(o.status==="ORDER_PLACED"?[{label:"Decline",close:true,run:()=>{setCancelOrder(o);location.hash="order-"+o.id;}}]:[])]
  }));
  return <div className="mother-workspace">
    <PartnerWorkHighlights role="MOTHER" active={workspace.orders.length} tomorrowDemand={demand} name={name} kitchenName={workspace.kitchen.name} locationValue={workspace.kitchen.hasLocation?"Kitchen pin saved":"Add your kitchen pickup pin"} todayCount={todayListed} prepCount={toPrepare} paidToday={paidToday} qrToday={qrToday} unpaidToday={unpaidToday} pending={workspace.orders.filter(o=>o.status==="ORDER_PLACED"&&(o.cod||o.paymentStatus==="CAPTURED")).length} kitchenAlert={!workspace.kitchen.approved?"Waiting for Paustik approval":!workspace.kitchen.hasLocation?"Add your kitchen pickup pin":""} highlights={kitchenWorkHighlights(workspace.orders.filter(o=>o.cod||o.paymentStatus==="CAPTURED"))} workMetrics={[
      {label:"Incoming orders",value:workspace.orders.filter(o=>kitchenOrderStage(o)==="accept").length,href:"#incoming-orders",stage:"accept"},
      {label:"To prepare",value:workspace.orders.filter(o=>kitchenOrderStage(o)==="prepare").length,href:"#incoming-orders",stage:"prepare"},
      {label:"Pickup",value:workspace.orders.filter(o=>kitchenOrderStage(o)==="pickup").length,href:"#incoming-orders",stage:"pickup"},
      {label:"On the way",value:workspace.orders.filter(o=>kitchenOrderStage(o)==="onway").length,href:"#incoming-orders",stage:"onway"}
    ]} onMetric={stage=>{setWorkView("active");setPaymentView("all");setWorkStage(stage as KitchenWorkStage);setOpenOrder(null)}}/>
    <ActionRequestQueue popupOnly reminder items={operations} title="Active kitchen orders" busy={!!busyId} error={message}/>
    {message && <p className="workspace-message" role="status"><UiText text={message}/></p>}
    {problem && <p className="workspace-message is-error" role="alert"><UiText text={problem}/></p>}
    {demand&&<MotherDemand demand={demand} date={tomorrow} onReview={()=>revealKitchenSection("upcoming-orders")}/>}
      <article className="dashboard-card mother-orders-panel">
        <div className="workspace-section-heading"><h2 id="incoming-orders" tabIndex={-1}><UiText text="Kitchen orders"/></h2><ManualRefreshButton refresh={refresh}/></div>
        <PartnerOrderBrowser role="MOTHER" rows={workspace.orders} view={workView} change={v=>{setWorkView(v);setWorkStage("all");}} paid={paymentView} onPaid={v=>{setPaymentView(v);setWorkStage("all");}}/>
        <div hidden={workView!=="active"} className="pk-open-work">
        <nav className="kitchen-work-filters" aria-label={menuWord("Filter orders","ऑर्डर छाँटें","ଅର୍ଡର ଛାଣନ୍ତୁ")}>
          {(["all",...kitchenStages] as const).filter(stage=>stage!=="other"||workspace.orders.some(o=>kitchenOrderStage(o)==="other")).map(stage=><button type="button" aria-pressed={workStage===stage} key={stage} onClick={()=>{setWorkStage(stage);setOpenOrder(null);openedOrderAnchor.current=window.location.hash.slice(1);}}><strong>{stage==="all"?paymentOrders.length:paymentOrders.filter(o=>kitchenOrderStage(o)===stage).length}</strong><UiText text={stage==="all"?"All orders":kitchenStageLabels[stage]}/></button>)}
        </nav>
        {workspace.hasMoreOrders&&<p className="kitchen-queue-note"><UiText text="Showing {count} open orders. More orders are available." values={{count:orderCount}}/></p>}
        {([{id:"overdue-orders",label:"Overdue orders",days:overdueOrders},{id:"today-orders",label:"Today’s orders",days:todaysOrders},{id:"upcoming-orders",label:"Upcoming orders",days:upcomingOrders}]).map(group=><section className="kitchen-order-period" id={group.id} key={group.id} >
        <h3><UiText text={group.label}/></h3>
        {group.days.length ? <div className="kitchen-order-days">{group.days.map(([date,orders]) => <details className="kitchen-order-day" name="kitchen-order-day" key={date} open={date===firstOpenDate} onToggle={event=>{if(!event.currentTarget.open&&orders.some(order=>order.id===openOrder))setOpenOrder(null);}}>
          <summary><span className="kitchen-order-day-title"><UiDate value={date+"T12:00:00+05:30"} dateOnly/>{group.id==="upcoming-orders"&&demandByDate.has(date)&&<small className="pk-day-total">{demandTotal(demandByDate.get(date)!)} {menuWord("portions","थालियाँ","ଥାଳି")}</small>}</span><span className="customer-count"><UiText text={!orders.length?"Meal requests":orders.length===1?"1 order":"{count} orders"} values={{count:orders.length}}/></span><span className="kitchen-order-chevron" aria-hidden="true">›</span>{group.id==="upcoming-orders"&&demandByDate.has(date)&&<DemandStats demand={demandByDate.get(date)!}/>}</summary>
          {group.id==="upcoming-orders"&&demandByDate.has(date)&&<div className="pk-day-demand-details"><DemandDishes demand={demandByDate.get(date)!}/>{demandByDate.get(date)!.pending>0&&<a href="#meal-review"><UiText text="Review meal requests"/> →</a>}{workspace.hasMoreOrders&&<small>{menuWord("Demand includes orders beyond this list.","मांग में इस सूची से बाहर के ऑर्डर भी हैं।","ଚାହିଦାରେ ଏହି ତାଲିକା ବ୍ୟତୀତ ଅର୍ଡର ଅଛି।")}</small>}</div>}
          <div className="workspace-record-list">{orders.map(order => <article key={order.id} id={"order-"+order.id} className="kitchen-queue-order">
          <div className="workspace-record-head"><strong>{order.orderNumber}</strong><span className={"customer-status customer-status-" + order.status.toLowerCase()}><UiText text={order.status.toLowerCase().replaceAll("_"," ")}/></span></div>
          <ul className="kitchen-queue-items">{order.items.map((item,index)=><li key={index}>{item}</li>)}</ul>
          <div className="kitchen-queue-meta"><span>{order.customer}</span><span>{new Intl.DateTimeFormat(locale, { timeStyle:"short", timeZone:"Asia/Kolkata" }).format(new Date(order.scheduledFor))} IST · {money(order.total,"INR")}</span></div>
          <div className="pk-order-payment-label"><OrderBadge payment status={order.paymentStatus}/>{order.cod?<UiText text="Pay later"/>:order.reservationExpired?<UiText text="Payment window expired"/>:null}</div>
          <div className="workspace-record-actions kitchen-queue-actions">
            {kitchenOrderStage(order)==="payment"&&<span><UiText text={order.reservationExpired?"Payment window expired":order.status==="CONFIRMED"?"Awaiting payment before cooking":"Payment pending"}/></span>}
            {order.status === "ORDER_PLACED" && (order.cod||order.paymentStatus==="CAPTURED") && <SlideAction label="Accept order" onConfirm={()=>void updateOrder(order,"CONFIRMED")} disabled={!!busyId}/>}
            {order.status === "CONFIRMED" && (order.cod||order.paymentStatus==="CAPTURED") && <SlideAction label="Start cooking" onConfirm={()=>void updateOrder(order,"PREPARING")} disabled={!!busyId}/>}
            {order.status === "PREPARING" && <SlideAction label="Ready for courier" onConfirm={()=>void updateOrder(order,"READY_FOR_PICKUP")} disabled={!!busyId}/>}
            {order.status === "READY_FOR_PICKUP" && <span><UiText text={order.ownFleet?"Assign delivery":"Waiting for an approved courier to claim."}/>{order.canRequestDelivery&&<> · <a href="#kitchen-delivery-management" onClick={()=>revealKitchenSection("kitchen-delivery-management")}><UiText text="Assign delivery"/> →</a></>}</span>}
            {order.status === "DELIVERY_ASSIGNED" && <button type="button" className="button" aria-expanded={openOrder===order.id} onClick={()=>setOpenOrder(openOrder===order.id?null:order.id)}><UiText text={openOrder===order.id?"Close pickup details":"Pickup & tracking"}/></button>}
            {order.status === "PICKED_UP" && <span><UiText text="Courier picked up this order."/></span>}
            {order.status === "OUT_FOR_DELIVERY" && <span><UiText text="Courier is on the way to the customer."/></span>}
          </div>
          {order.status === "DELIVERY_ASSIGNED"&&openOrder===order.id&&<div className="kitchen-pickup-panel"><KitchenPickupCode orderId={order.id}/><PickupLiveRoute orderId={order.id}/></div>}
          <details className="kitchen-queue-secondary"><summary><UiText text="Order details & actions"/></summary>
            {order.deliveryArea&&<p>{order.deliveryArea}</p>}
            <OrderCalls role="MOTHER" key={"calls-"+order.id+order.status} orderId={order.id} status={order.status}/>
            <OrderMilestonesPanel status={order.status}/>{["PREPARING","READY_FOR_PICKUP","DELIVERY_ASSIGNED","PICKED_UP","OUT_FOR_DELIVERY"].includes(order.status)&&<OrderPhotos key={order.id+order.status} orderId={order.id} writable/>}
            {["ORDER_PLACED","CONFIRMED","PREPARING","READY_FOR_PICKUP","DELIVERY_ASSIGNED"].includes(order.status)&& (order.status!=="ORDER_PLACED"||order.cod||order.paymentStatus==="CAPTURED")&&<button type="button" className="button button-quiet kitchen-order-cancel" disabled={!!busyId} onClick={()=>setCancelOrder(order)}><UiText text={order.status==="ORDER_PLACED"?"Decline":"Cancel order"}/></button>}
          </details>
          {cancelOrder?.id===order.id&&<CancellationForm orderNumber={order.orderNumber} kitchen busy={busyId===order.id} description="Choose a reason for cancelling this meal. Eligible paid value will return to the customer." onClose={()=>setCancelOrder(null)} onConfirm={(reason,note)=>void updateOrder(order,"CANCELLED",reason,note)}/>}
        </article>)}</div></details>)}</div> : <div className="customer-empty-state"><strong><UiText text="No open orders yet"/></strong></div>}
        </section>)}
        {workspace.hasMoreOrders&&orderLimit<KITCHEN_ORDER_MAX&&<button type="button" className="button button-quiet" disabled={loadingMore||!!busyId} onClick={()=>{setLoadingMore(true);setOrderLimit(n=>Math.min(KITCHEN_ORDER_MAX,n+KITCHEN_ORDER_PAGE_SIZE));}}><UiText text={loadingMore?"Loading…":"Load more orders"}/></button>}
        {workspace.hasMoreOrders&&orderLimit>=KITCHEN_ORDER_MAX&&<p role="status"><UiText text="More open orders exist. Complete the earliest orders and refresh."/></p>}
        </div>
      </article>
    {(!workspace.kitchen.hasLocation||!workspace.kitchen.approved||!workspace.kitchen.acceptingOrders)&&<aside className="pk-kitchen-help">
     <strong>{menuWord("Before you publish","प्रकाशित करने से पहले","ପ୍ରକାଶ କରିବା ପୂର୍ବରୁ")}</strong>
     <p>{menuWord("You can save dishes as drafts while you finish setup.","सेटअप पूरा होने तक व्यंजन ड्राफ़्ट में रख सकते हैं।","ସେଟଅପ୍ ସରିବା ପର୍ଯ୍ୟନ୍ତ ଖାଦ୍ୟ ଡ୍ରାଫ୍ଟରେ ରଖିପାରିବେ।")}</p>
     {!workspace.kitchen.hasLocation?<a href="#kitchen-location" onClick={()=>revealKitchenSection("kitchen-location")}><UiText text="Add your kitchen pickup pin"/> →</a>:!workspace.kitchen.approved?<Link href="/mother/quality"><UiText text="Check FSSAI & inspection status"/> →</Link>:<a href="#kitchen-summary" onClick={()=>revealKitchenSection("kitchen-summary")}><UiText text="Kitchen settings, approval & other tools"/> →</a>}
    </aside>}
    <section className="pk-menu-start">
      <div><h2>{menuWord("Your menu","आपका मेन्यू","ଆପଣଙ୍କ ମେନୁ")}</h2><button type="button" onClick={()=>{revealKitchenSection("pk-menu-guide");document.getElementById("pk-menu-guide")?.scrollIntoView({block:"start"})}}>{menuWord("How to publish","कैसे प्रकाशित करें","ପ୍ରକାଶ କିପରି କରିବେ")}</button></div>
      <nav aria-label={menuWord("Menu shortcuts","मेन्यू विकल्प","ମେନୁ ବିକଳ୍ପ")}>
        <button type="button" onClick={()=>addMeal(false)}><AppIcon name="menu"/><UiText text="Add a meal"/></button>
        <a href="#repeat-dish" onClick={()=>{setReuse(true);revealKitchenSection("repeat-dish")}}><AppIcon name="calendar"/>{menuWord("Reuse dish","पुराना व्यंजन","ପୁରୁଣା ବ୍ୟଞ୍ଜନ")}</a>
        <a href="#scheduled-menu" onClick={()=>revealKitchenSection("scheduled-menu")}><AppIcon name="orders"/><UiText text="Scheduled meals"/></a>
      </nav>
    </section>
    <div className="kitchen-daily-actions" aria-label="Daily meal planning">
      <a href="#today-menu" className="kitchen-daily-action" onClick={()=>revealKitchenSection("today-menu")}><AppIcon name="menu"/><span><strong><UiText text="Today’s menu"/></strong><small><UiText text="{count} live meals" values={{count:todayListed}}/></small></span><span aria-hidden="true">›</span></a>
      <button type="button" className="kitchen-daily-action" aria-expanded={planning} aria-controls="tomorrow-planner" onClick={()=>setPlanning(v=>!v)}><AppIcon name="calendar"/><span><strong><UiText text="Plan tomorrow’s menu"/></strong><small><UiText text="{count} scheduled meals" values={{count:tomorrowCount}}/></small></span><span aria-hidden="true">{planning?"−":"›"}</span></button>
    </div>
    <div id="tomorrow-planner" hidden={!planning} className="kitchen-today kitchen-tomorrow-planner">
      <Tomorrow key={localToday} tomorrow={tomorrow} todayMeals={todayMeals} menus={workspace.menus} refresh={refresh} add={()=>addMeal(false,tomorrow)}/>
    </div>
    <details id="today-menu" className="kitchen-today kitchen-dashboard-disclosure">
      <summary className="kitchen-dashboard-summary"><AppIcon name="menu"/><span><strong><UiText text="Today’s menu"/></strong><small><UiText text="{count} live meals" values={{count:todayListed}}/> · <UiText text="{count} scheduled meals" values={{count:todayMeals.length}}/></small></span><span className="kitchen-disclosure-arrow" aria-hidden="true">›</span></summary>
      <div className="kitchen-dashboard-content">
      <header className="kitchen-overview-heading"><ManualRefreshButton refresh={async()=>{await refresh();router.refresh();}}/></header>
      <div className="kitchen-overview-grid">
      <div className="kitchen-menu-column">
        <div className="kitchen-label"><a href="#scheduled-menu" onClick={()=>revealKitchenSection("scheduled-menu")}><UiText text="Edit menu"/></a></div>
      {todayMeals.length ? <div className="glass-dishes">{todayMeals.map(item=><button key={item.id} type="button" onClick={()=>editMeal(item)}>
        <MealCatalogPhoto tier={item.tier} name={item.name} mealPeriod={item.mealPeriod}/><span><strong>{item.name}</strong><small>₹{item.price} · {item.deliveryTime} · {item.isPublished&&item.isAvailable?<>{item.servings+(item.releasedSingleServings??0)>0?<>{item.servings+(item.releasedSingleServings??0)} <UiText text="left"/></>:<UiText text="Sold out"/>}</>:<UiText text="Not live"/>}</small></span><span>›</span>
      </button>)}</div>:<p><UiText text="No meals scheduled for today. Add a meal or reuse a saved dish."/></p>}
      </div>
      </div>
      <div className="kitchen-links service-shortcuts">






        <Link className="service-market pk-product-add" href="/mother/marketplace?add=product#product-editor"><AppIcon name="shop"/><UiText text="Add homemade product"/></Link>
        <Link className="service-help" href="/help"><AppIcon name="help"/><UiText text="Help & support"/></Link>
      </div>
      </div>
    </details>
    {workspace.kitchen.approved&&<KitchenDeliveryManagement orders={workspace.orders} ownFleet={workspace.kitchen.ownFleet??false} onChanged={refresh}/>}
    <MealRequests kitchen/>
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
    
    <details id="kitchen-income" className="dashboard-card kitchen-dashboard-disclosure" open={incomeOpen} onToggle={e=>setIncomeOpen(e.currentTarget.open)}>
      <summary className="kitchen-dashboard-summary"><AppIcon name="pay"/><span><strong><UiText text="Kitchen income"/></strong><small><UiText text="Earnings, payouts & planning"/></small></span><span className="kitchen-disclosure-arrow" aria-hidden="true">›</span></summary>
      {incomeOpen&&<PartnerIncomePanel role="MOTHER" compact/>}
    </details>
    <details className="dashboard-card kitchen-dashboard-disclosure kitchen-editor-disclosure" id="mother-orders">
      <summary className="kitchen-dashboard-summary"><AppIcon name="menu"/><span><strong><UiText text="Manage menu"/></strong><small><UiText text="Add a meal"/> · <UiText text="Reuse a saved dish"/></small></span><span className="kitchen-disclosure-arrow" aria-hidden="true">›</span></summary>
      <section className="mother-work-grid">
      <article className="dashboard-card mother-menu-editor">
        <div className="workspace-section-heading">
          <div><h2 id="weekly-menu"><UiText text={reuse?"Schedule saved dish":editing ? "Update meal" : "Add a meal"}/></h2></div>




        </div>
        {(!workspace.kitchen.approved||!workspace.kitchen.hasLocation||!workspace.kitchen.acceptingOrders)&&<p className="mother-menu-publish-note"><UiText text={!workspace.kitchen.approved ? "Drafts only · Kitchen approval pending"
          : !workspace.kitchen.hasLocation ? "Drafts only · Add your kitchen pickup pin"
          : !workspace.kitchen.acceptingOrders ? "Drafts only · Kitchen is not accepting orders"
          : ""}/></p>}
        <KitchenGuide/>
        <div id="repeat-dish" className="pk-reuse-switch">
          {reuse&&<button type="button" className="plain-button" onClick={()=>{setReuse(false);history.replaceState(history.state,"","#weekly-menu")}}>← <UiText text={editing?"Update meal":"Add a meal"}/></button>}
          {!reuse&&!editing&&!published&&<button type="button" className="plain-button" onClick={()=>setReuse(true)}><UiText text="Reuse a saved dish"/> →</button>}
        </div>

        <div id="pk-reuse" hidden={!reuse}><SavedMealScheduler onSaved={refresh} revision={workspace.menus.length}/></div>
        <div id="pk-create" hidden={reuse}>
        {published?<section role="status" tabIndex={-1} id="pk-live-meal">
          <strong>✓ {menuWord("Meal published","भोजन प्रकाशित हुआ","ଖାଦ୍ୟ ପ୍ରକାଶିତ ହେଲା")}</strong>
          <h3>{published.name}</h3><p>{published.date} · {published.time} IST · {published.quantity} <UiText text="Servings available"/></p>
          <a href="#scheduled-menu" onClick={()=>revealKitchenSection("scheduled-menu")}><UiText text="See scheduled meals"/> →</a>
          <button type="button" className="button" onClick={()=>addMeal(false,published.date)}>{menuWord("Add another meal","एक और भोजन जोड़ें","ଆଉ ଏକ ଖାଦ୍ୟ ଯୋଡ଼ନ୍ତୁ")}</button>
        </section>:<>
        {editing&&<p className="mother-gate-note"><strong>{editing.serviceDate} · </strong><UiText text="Dish details apply to its scheduled dates. Servings and time apply to this date."/></p>}
        <form className="workspace-form mother-simple-menu-form" key={editing?.id || "new-meal-"+newMealVersion} onSubmit={saveMenu}>
          {!editing&&sessionDraft?.kitchen===workspace.kitchen.id&&mealStep===1&&<button type="button" className="button button-quiet" onClick={e=>{
            const form=e.currentTarget.form!;
            for(const field of form.querySelectorAll<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>("[name]")){
              if(field instanceof HTMLInputElement&&field.type==="checkbox")field.checked=sessionDraft.fields.has(field.name);
              else if(sessionDraft.fields.has(field.name))field.value=String(sessionDraft.fields.get(field.name));
            }
            setPriceDraft(Number(sessionDraft.fields.get("price")));
            setMealSave(null);
          }}>{menuWord("Resume draft","ड्राफ्ट खोलें","ଡ୍ରାଫ୍ଟ ଖୋଲନ୍ତୁ")}</button>}
          <progress value={mealStep} max={3} aria-label={menuWord("Meal setup","भोजन","ଭୋଜନ")}/>
          <div className="ops-step" hidden={mealStep!==1}><h3><span>1</span>{menuWord("Choose meal","भोजन चुनें","ଖାଦ୍ୟ ଓ ଦର")}</h3>
          <label><UiText text="Meal type"/><select name="mealPeriod" defaultValue={editing?.mealPeriod??"LUNCH"} onChange={e=>{
            const time=e.currentTarget.form?.elements.namedItem("deliveryTime");
            const period=e.currentTarget.value;
            suggestMealPrice(e.currentTarget.form);
            if(time instanceof HTMLInputElement && !slotAllowed(period,time.value)) time.value=period==="BREAKFAST"?"08:30":period==="DINNER"?"19:00":"12:30";
          }}><option value="BREAKFAST"><UiText text="Good morning · Breakfast"/></option><option value="LUNCH"><UiText text="Good afternoon · Lunch"/></option><option value="DINNER"><UiText text="Good evening · Dinner"/></option></select></label>
          <MealNameField initial={editing?.name} onTier={suggestMealPrice}/>
          </div><div className="ops-step" hidden={mealStep!==2}><h3><span>2</span>{menuWord("Meal details","भोजन का विवरण","ଖାଦ୍ୟ ବିବରଣୀ")}</h3>
          <label><UiText text="Meal description"/><textarea name="description" required minLength={3} maxLength={800} rows={2} defaultValue={editing?.description||[editing?.components.join(", "),editing?.ingredients?.length?"Ingredients: "+editing.ingredients.join(", "):"",editing?.allergens?.length?"Allergens: "+editing.allergens.join(", "):""].filter(Boolean).join(". ")}/><small><UiText text="Describe the food. Include ingredients or allergy information here if needed."/></small></label>
          <div className="workspace-form-row"><label><UiText text="Dish category"/><select name="tier" defaultValue={editing?.tier??"BASE"} onChange={e=>{e.currentTarget.dataset.manual="true";suggestMealPrice(e.currentTarget.form);}}>{Object.entries(MEAL_PRICE_TIERS).map(([value,rule])=><option value={value} key={value}><UiText text={rule.label}/></option>)}</select></label>
          <label>{editing&&!editing.deliveryIncluded?<UiText text="Price (₹)"/>:menuLang==="hi"?"डिलीवरी से पहले राशि (₹)":menuLang==="or"?"ଡେଲିଭରି ପୂର୍ବରୁ ରାଶି (₹)":"Kitchen amount before delivery (₹)"}<input onChange={e=>{e.target.dataset.edited="true";setPriceDraft(Number(e.target.value));}} name="price" inputMode="numeric" type="number" min={1} step="1" required defaultValue={editing?.price??69}/></label></div>
          <label className="special-meal-choice"><input name="oneTimeOnly" type="checkbox" defaultChecked={editing?.oneTimeOnly??newSpecial}/><UiText text="One-day special · reserve servings for single orders"/></label>
          </div><div className="ops-step" hidden={mealStep!==3}><h3><span>3</span>{menuWord("When and how many","कब और कितनी थालियाँ","କେବେ ଓ କେତେ ଥାଳି")}</h3>
          <div className="workspace-form-row"><label><UiText text="Servings available"/><input name="servings" inputMode="numeric" type="number" min={1} max={200} required defaultValue={editing?.servings??10}/></label><label><UiText text="Serving date"/><input name="serviceDate" type="date" min={localToday} required defaultValue={editing?.serviceDate??(newDate||localToday)} disabled={Boolean(editing)}/></label><label><UiText text="Delivery time (India)"/><input name="deliveryTime" type="time" min="06:00" max="21:00" required defaultValue={editing?.deliveryTime??"12:30"}/></label></div>
          {!editing&&<div className="pk-fast-date">{[localToday,tomorrow].map((day,i)=><button key={day} type="button" onClick={e=>{
            const input=e.currentTarget.form?.elements.namedItem("serviceDate");
            if(input instanceof HTMLInputElement){input.value=day;input.dispatchEvent(new Event("change",{bubbles:true}));input.focus({preventScroll:true});}
           }}>{i?menuWord("Tomorrow","कल","ଆସନ୍ତାକାଲି"):menuWord("Today","आज","ଆଜି")} · {day.slice(8)}/{day.slice(5,7)}</button>)}</div>}
          <strong>{reviewDish}</strong></div>
          <div className="workspace-form-actions">
          {!editing&&mealStep===3&&workspace.kitchen.approved&&workspace.kitchen.hasLocation&&workspace.kitchen.acceptingOrders&&<button type="button" className="button button-quiet" disabled={busyId==="menu"} onClick={event=>{
            setSessionDraft({kitchen:workspace.kitchen.id,fields:new FormData(event.currentTarget.form!)});
            setMealSave({text:menuWord("Draft saved until you leave this page.","पेज छोड़ने तक ड्राफ्ट सुरक्षित है।","ଏହି ପୃଷ୍ଠା ଛାଡ଼ିବା ଯାଏଁ ଡ୍ରାଫ୍ଟ ରହିବ।")});
          }}>{menuWord("Save draft on this page","इस पेज पर ड्राफ्ट रखें","ଏହି ପୃଷ୍ଠାରେ ଡ୍ରାଫ୍ଟ ରଖନ୍ତୁ")}</button>}
          {mealStep>1&&<button type="button" className="button button-quiet" disabled={busyId==="menu"} onClick={()=>setMealStep(mealStep-1)}><UiText text="Back"/></button>}
          {mealStep<3?<button type="button" key="next" className="button" onClick={event=>{
            const f=event.currentTarget.form!;
            for(const field of f.querySelectorAll<HTMLInputElement>(".ops-step:not([hidden]) :is(input,select,textarea)"))if(!field.reportValidity())return;
            const draft=new FormData(f);
            setReviewDish(String(draft.get("name"))+" · ₹"+draft.get("price"));
            setMealStep(mealStep+1);
            f.scrollIntoView({block:"start"});
          }}><UiText text="Next"/></button>:<button key="submit" className="button button-warm" type="submit" disabled={busyId==="menu"}><UiText text={busyId==="menu"?"Saving…":editing?"Save changes":workspace.kitchen.approved&&workspace.kitchen.hasLocation&&workspace.kitchen.acceptingOrders?menuWord("Publish meal","भोजन प्रकाशित करें","ଖାଦ୍ୟ ପ୍ରକାଶ କରନ୍ତୁ"):"Save draft"}/></button>}{editing&&<button className="button button-quiet" type="button" onClick={()=>{setPriceDraft(null);setMealStep(1);setEditing(null)}}><UiText text="Cancel edit"/></button>}</div>
          {mealSave&&<p className="mother-menu-result" role={mealSave.error?"alert":"status"}><UiText text={mealSave.text}/>{!mealSave.error&&<> <a href="#scheduled-menu" onClick={()=>revealKitchenSection("scheduled-menu")}><UiText text="See scheduled meals"/> →</a></>}</p>}
          <details className="pk-price-guide">
            <summary><UiText text="Pricing & delivery fees"/></summary>
            {(!editing||editing.deliveryIncluded)&&<small>{menuLang==="hi"?"सुझाया गया भोजन मूल्य":menuLang==="or"?"ପ୍ରସ୍ତାବିତ ଖାଦ୍ୟ ମୂଲ୍ୟ":"Suggested meal price"} · ₹{menuPrice(Math.max(1,priceDraft??editing?.price??69),8,0)}</small>}
            {workspace.kitchen.deliveryFeePaise==null?<>
              <small><strong><UiText text="Standard Paustik pricing"/></strong></small>
            </>:<>
              <small><strong><UiText text={workspace.kitchen.deliveryFeePaise===0?"Free delivery":workspace.kitchen.deliveryPerKmPaise?"Kitchen distance fee":"Kitchen flat fee"}/></strong> · ₹{(workspace.kitchen.deliveryFeePaise/100).toFixed(2)}{!!workspace.kitchen.deliveryPerKmPaise&&<> + ₹{(workspace.kitchen.deliveryPerKmPaise/100).toFixed(2)}/km</>}. <UiText text="Manage in Delivery management."/></small>

            </>}
            <small><UiText text="Breakfast starts at ₹50. Veg lunch and dinner start at ₹49 (₹69 suggested). Non-veg starts at ₹89."/></small>
          </details>
          <p className="mother-menu-support"><UiText text="Publish at least three different dates in the same meal period to show a subscription."/></p>
        </form></>}
        </div>
      </article>


    </section>
    </details>

    <details className="dashboard-card kitchen-dashboard-disclosure kitchen-scheduled-disclosure">
      <summary className="kitchen-dashboard-summary"><AppIcon name="calendar"/><span><strong><UiText text="Scheduled meals"/></strong><small><UiText text="{count} scheduled meals" values={{count:workspace.menus.length}}/></small></span><span className="kitchen-disclosure-arrow" aria-hidden="true">›</span></summary>
      <section className="mother-menu-list">
      <div className="workspace-section-heading"><div><span className="eyebrow"><UiText text="Your kitchen"/></span><h2 id="scheduled-menu"><UiText text="Scheduled meals"/></h2></div><span className="customer-count">{visibleMenus.length}</span></div>
          {workspace.menus.some(item=>!item.isPublished)&&<button className="button button-small button-quiet" type="button" onClick={publishDrafts}
            disabled={busyId==="publish" || !workspace.kitchen.approved || !workspace.kitchen.hasLocation || !workspace.kitchen.acceptingOrders}>
            <UiText text={busyId==="publish" ? "Publishing…" : "Publish saved drafts"}/>
          </button>}
      <WeeklyMenuRepeat onSaved={refresh}/>
      <div className="pk-subscription-readiness"><strong><UiText text="Subscription availability"/></strong><div>{["BREAKFAST","LUNCH","DINNER"].map((period,i)=>{const now=new Date();const days=subscriptionDayCount(workspace.menus.filter(m=>{const delivery=mealDeliveryInstant(new Date(m.serviceDate+"T00:00:00Z"),m.deliveryTime);return workspace.kitchen.approved&&workspace.kitchen.acceptingOrders&&workspace.kitchen.hasLocation&&m.isPublished&&m.isAvailable&&delivery.getTime()>=now.getTime()+30*60000&&delivery.getTime()<=now.getTime()+7*86400000&&!weeklyPaymentExpired(weeklyMealSchedule(delivery,workspace.kitchen.weeklyCookingLeadMinutes).paymentDueAt,now);}),period);return <span key={period}><UiText text={["Breakfast","Lunch","Dinner"][i]}/> <b>{Math.min(days,7)}/7</b><small><UiText text={days>=3?"Available plans":"Not listed yet"}/>{days>=3&&<> · {SUBSCRIPTION_PRESETS.filter(n=>n<=days).join(" / ")} <UiText text="days"/></>}</small></span>})}</div></div><div className="mother-menu-date-controls"><label><UiText text="Serving date"/><input type="date" value={menuDate} onChange={e=>{setMenuDate(e.target.value);setAllDates(false);}}/></label><button type="button" aria-pressed={allDates} onClick={()=>setAllDates(v=>!v)}><UiText text={allDates?"Show selected day":"Show all scheduled dates"}/></button></div>
      {visibleMenus.length ? <div className="workspace-menu-list scheduled-meal-list">{visibleMenus.map((item) => <article className={item.oneTimeOnly?"pk-once-row":"pk-plan-row"} key={item.id}>
        <details className="scheduled-meal-row">
          <summary><MealCatalogPhoto tier={item.tier} name={item.name} mealPeriod={item.mealPeriod}/>
            <span><strong><UiText text={item.name}/></strong><small><b className="pk-price">{money(item.price,"INR")}</b> · {item.deliveryTime} · {item.servings+(item.releasedSingleServings??0)>0?<>{item.servings+(item.releasedSingleServings??0)} <UiText text="left"/></>:<UiText text="Sold out"/>}</small><small>{dateLabel(item.serviceDate)} · <UiText text={item.oneTimeOnly?"One-day special":item.mealPeriod??"LUNCH"}/> · <UiText text={!item.isPublished?"Draft":!workspace.kitchen.acceptingOrders||!item.isAvailable?"Unavailable":item.servings+(item.releasedSingleServings??0)<=0?"Sold out":"Live"}/></small></span>
            <b className="scheduled-meal-arrow" aria-hidden="true">›</b>
          </summary>
          <div className="workspace-record-actions pk-menu-tools"><button type="button" onClick={()=>editMeal(item)}><UiText text="Edit"/></button><button type="button" onClick={()=>removeMenu(item)} disabled={busyId===item.id}><UiText text="Remove"/></button></div>
        </details>
      </article>)}</div> : <div className="customer-empty-state"><strong><UiText text="Your menu is empty"/></strong><span><UiText text="Add a meal and choose its date, servings and price to build the weekly menu."/></span></div>}
    </section>
    </details>
    <details className="dashboard-card mother-kitchen-settings" open={!workspace.kitchen.approved||!workspace.kitchen.hasLocation}><summary><UiText text="Kitchen settings, approval & other tools"/></summary><section className="mother-summary-grid" id="kitchen-summary" aria-label="Kitchen status">
      <article><span><UiText text="Kitchen"/></span><strong>{workspace.kitchen.name}</strong><small><UiText text={workspace.kitchen.approved ? "Kitchen account approved" : "Waiting for Paustik approval"}/></small><Link href="/mother/quality"><UiText text="Check FSSAI & inspection status"/> →</Link></article>
      <article><span><UiText text="Menu items"/></span><strong>{workspace.menus.filter((item) => item.isPublished && item.isAvailable).length}</strong><small><UiText text="Live and available to customers"/></small></article>
      
    </section>

    <WeeklyCookingSetting minutes={workspace.kitchen.weeklyCookingLeadMinutes}/>
    <section className="mother-location-panel" id="kitchen-location">
      <div><span className="eyebrow"><UiText text="Kitchen location"/></span><h2><UiText text={workspace.kitchen.hasLocation ? "Kitchen pin saved" : "Add your kitchen pickup pin"}/></h2><p><UiText text="Customers within 25 km can order when delivery is available. Use your pickup code for handover; GPS is optional."/></p><label className="mother-radius-setting"><UiText text="Customer delivery area"/><select value={marketplaceRadiusKm} onChange={(event) => setMarketplaceRadiusKm(Number(event.target.value))}>{[25].map((radius) => <option key={radius} value={radius}>{radius} <UiText text="km"/></option>)}</select></label></div>
      <button className="button button-small" type="button" onClick={pinKitchen} disabled={busyId === "location"}><UiText text={busyId === "location" ? "Waiting for GPS…" : workspace.kitchen.hasLocation ? "Refresh kitchen pin" : "Use this device location"}/></button>
    </section><nav className="mother-shortcuts" aria-label="Kitchen tools"><a href="#weekly-menu" onClick={()=>{setReuse(false);revealKitchenSection("weekly-menu")}}><UiText text="Add / update meals ↓"/></a><Link href="/mother/marketplace#product-requests"><UiText text="Product requests →"/></Link><Link href="/mother/marketplace"><UiText text="Sell homemade products →"/></Link><Link href="/mother/bulk"><UiText text="Bulk bookings →"/></Link><Link href="/mother/quality"><UiText text="Photos, FSSAI & inspections →"/></Link><Link href="/mother-guide"><UiText text="Start your Mother Kitchen"/> →</Link></nav></details>
    <nav className="pk-mother-tool-grid" aria-label={menuWord("Kitchen tools","रसोई के विकल्प","ରୋଷେଇ ଉପକରଣ")}>
      <a href="#repeat-week" onClick={()=>revealKitchenSection("repeat-week")}><AppIcon name="calendar"/><UiText text="Repeat weekly menu"/></a>
      <a href="#today-orders" onClick={()=>revealKitchenSection("today-orders")}><AppIcon name="orders"/><UiText text="Today’s orders"/></a>
      <a href="#upcoming-orders" onClick={()=>revealKitchenSection("upcoming-orders")}><AppIcon name="calendar"/><UiText text="Upcoming orders"/></a>
      <a href="#kitchen-income" onClick={()=>{setIncomeOpen(true);revealKitchenSection("kitchen-income")}}><AppIcon name="pay"/><UiText text="Earnings"/></a>
      <a href="#partner-payouts" onClick={()=>{setIncomeOpen(true);window.setTimeout(()=>{revealKitchenSection("partner-payouts");document.getElementById("partner-payouts")?.scrollIntoView({block:"start"});},150);}}><AppIcon name="pay"/><UiText text="Payouts"/></a>
      <a href="#partner-feedback"><AppIcon name="people"/><UiText text="Feedback"/></a>
    </nav>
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
 const rows=todayMeals.map(m=>({m,qty:counts[m.id]??Math.max(1,m.servings),exists:scheduled(m,menus,dates)}));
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
    <MealCatalogPhoto tier={m.tier} name={m.name} mealPeriod={m.mealPeriod}/><span><strong>{m.name}</strong><small>₹{m.price} · {m.deliveryTime}</small></span>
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
