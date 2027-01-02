"use client";
import {PartnerOrderBrowser,type WorkView} from "./partner-order-browser";
import {OrderBadge} from "./order-browse";
import {matchesPartnerPayment,type PartnerPayment as PaymentFilter} from "./partner-order-browser";
import {LiveDeliveryMap} from "./live-delivery-map";
import {ActionRequestQueue} from "./action-request-queue";
import {validMapPoint} from "@/lib/google-maps";
import {LIVE_ROUTE_FRESH_MS} from "@/lib/live-delivery-privacy";
import {PartnerWorkHighlights} from "./partner-work-highlights";
import {usePartnerOrdersAnchor} from "@/components/customer-orders-shortcut";
import {riderWorkHighlights} from "@/lib/partner-work-highlights";
import {OrderMilestonesPanel} from "@/components/order-milestones";
import {WorkspaceState} from "@/components/workspace-state";
import {OrderPhotos} from "@/components/order-photos";
import { ManualRefreshButton } from "@/components/manual-refresh-button";
import {SlideAction} from "./slide-action";
import {DeliveryPaymentQr} from "./delivery-payment-qr";
import {DeliveryReleaseForm} from "@/components/delivery-release-form";

import {ExtraPay} from "./extra-pay";
import { MEAL_DELIVERY_REMINDER_MINUTES } from "@/lib/service-windows";
import { MAX_BATCH_ORDERS } from "@/lib/dispatch-rules";
import {nextOffer,dueSoon} from "@/lib/rider-inbox";
import {useOrderGreeting} from "@/components/order-greeting";

import { OrderCalls } from "@/components/order-calls";
import Link from "next/link";
import { DeliveryChimeControl, useDeliveryChime, useUpcomingChime, useOfferRing, useIncomingRefresh } from "@/components/delivery-chime";
import {AppIcon} from "@/components/app-icon";
import { PartnerIncomePanel } from "@/components/partner-income-panel";
import { incomeMoney, type EstimatePolicy } from "@/lib/earnings-estimates";
import { UiText,useUiLanguage } from "@/components/ui-language";
import { useCallback, useEffect, useRef, useState } from "react";

type DeliveryJob = {
  preferredOfferUntil?:string|null;service?:string;estimatedPay:number;routeDistanceKm:number|null;alertAt:string;isUpcoming?:boolean;
  extraLimit?:number;extraState?:string;cashPaise?:number;paymentStatus?:string; deliveryId: string; orderId: string; orderNumber: string; deliveryStatus: string; orderStatus: string;
  mealCount?:number; trackingReference: string | null; pickup: string; dropoff: string; items: string[]; scheduledFor: string;
  pickupPinned: boolean; dropoffPinned: boolean; isSharingLocation: boolean;
  pickupNavigation: string | null; dropoffNavigation: string | null;
};
import {ContactId} from "./contact-id";
type Jobs = { riderCode?:string; declined?:{orderId:string;orderNumber?:string;declinedAt:string;available:boolean}[]; planned?:DeliveryJob[]; available: DeliveryJob[]; assigned: DeliveryJob[]; upcoming:DeliveryJob[];userScope?:string;area?:{online:boolean;city:string;radiusKm:number;hasPin?:boolean;pin?:{latitude:number;longitude:number}|null;pickupsOpen?:boolean};zones?:{id:string;name:string;locality:string;city:string}[];policy?:EstimatePolicy;dispatch?:{handoverRadiusMeters:number;allowGpsHandover:boolean};capacity?:{arrangedBulk?:boolean;maxOrders:number;mealCapacity:number;vehicleCapacity?:number;activeOrders:number;activeMeals:number};route?:{id:string;kind:string}[] };
const nextAction: Record<string, { status: string; label: string }> = {
  ACCEPTED: { status: "GOING_TO_PICKUP", label: "Head to pickup" },
  GOING_TO_PICKUP: { status: "PICKED_UP", label: "Confirm pickup" },
  PICKED_UP: { status: "OUT_FOR_DELIVERY", label: "Start delivery" },
  OUT_FOR_DELIVERY: { status: "DELIVERED", label: "Confirm delivered" },
};

export function DeliveryWorkspace({name=""}:{name?:string}={}) {
  const greet=useOrderGreeting();
  const {language}=useUiLanguage();
  const copy=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
  const time=(date:string)=>new Date(date).toLocaleString(language==="or"?"or-IN":language==="hi"?"hi-IN":"en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})+" IST";
  const [jobs, setJobs] = useState<Jobs>({ available: [], assigned: [], upcoming:[] });
  const [loading, setLoading] = useState(true);
  const [workView,setWorkView]=useState<WorkView>("active");
  const [paymentView,setPaymentView]=useState<PaymentFilter>("all");
  usePartnerOrdersAnchor("DELIVERY_AGENT",!loading);
  const [routeStage,setRouteStage]=useState("all");
  const routeRows=jobs.assigned.filter(job=>matchesPartnerPayment(job,paymentView));
  const routeMatch=(status:string,stage:string)=>stage==="all"||(stage==="pickup"?["ASSIGNED","ACCEPTED","GOING_TO_PICKUP"].includes(status):["PICKED_UP","OUT_FOR_DELIVERY"].includes(status));
  const assignedVisible=routeRows.filter(job=>routeMatch(job.deliveryStatus,routeStage));
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState("");
  const [watchingId, setWatchingId] = useState("");
  const [shareAudience,setShareAudience] = useState<"MOTHER"|"CUSTOMER"|null>(null);
  const [gpsState, setGpsState] = useState("");
  const [autoResume, setAutoResume] = useState(true);
  const autoAttempted = useRef(new Set<string>());
  const [offer,setOffer]=useState<DeliveryJob|null>(null);
  const [offerError,setOfferError]=useState("");
  const requestedOfferHandled=useRef(false);
  const requestedDeliveryHandled=useRef(false);
  const assignedJobs = useRef<DeliveryJob[]>([]);
  const [batchPreview,setBatchPreview]=useState<{deliveryIds:string[];meals:number;estimate:number;route:{kind:string;orderNumber:string;area:string}[]}|null>(null);
  const [selectedJobs,setSelectedJobs]=useState<string[]>([]);
  const mealCapacity=jobs.capacity?.mealCapacity??5;
  const selectedMeals=jobs.available.filter(j=>selectedJobs.includes(j.deliveryId)).reduce((sum,j)=>sum+(j.mealCount??1),0);
  const remainingMeals=Math.max(0,mealCapacity-(jobs.capacity?.activeMeals??0));
  const [handoverCodes,setHandoverCodes]=useState<Record<string,string>>({});
  const [areaMessage,setAreaMessage]=useState("");const [areaBusy,setAreaBusy]=useState(false);
  const modal=useRef<HTMLDialogElement|null>(null);const seen=useRef(new Set<string>());
  const [myFix,setMyFix]=useState<{id:string;latitude:number;longitude:number;at:number}|null>(null);
  useEffect(()=>{
    if(!myFix)return;
    const handle=setTimeout(()=>setMyFix(null),Math.max(0,myFix.at+LIVE_ROUTE_FRESH_MS-Date.now()));
    return ()=>clearTimeout(handle);
  },[myFix]);
  const watchId = useRef<number | null>(null);
  const lastSentAt = useRef(0);

  const chime = useDeliveryChime();
  // Follow actionable offers even if the rider closes the details dialog.
  const pending = [...jobs.available, ...jobs.assigned.filter(job => job.deliveryStatus === "ASSIGNED")]
    .find(job => job.orderStatus === "READY_FOR_PICKUP" && !job.isUpcoming);
  const incoming=pending??offer;
  useOfferRing(chime,jobs.area?.online && !busyId && incoming ? incoming.deliveryId : undefined,undefined,
    incoming?.service==="Homemade product"?"product":"meal");
  useEffect(()=>{
    const timer=window.setTimeout(()=>setOfferError(""),0);
    return ()=>window.clearTimeout(timer);
  },[offer?.deliveryId]);
  const [lastCheck,setLastCheck]=useState(0);
  const reminders=dueSoon([...(jobs.planned??[]),...jobs.assigned],lastCheck);
  const reminder=reminders.map(j=>j.orderId+j.scheduledFor).join('|');
  useUpcomingChime(chime, !incoming && reminder ? "remind:"+reminder : undefined);
  const lastAppliedRefresh = useRef(0);
  const refreshSequence = useRef(0);

  const refresh = useCallback(async () => {
    const sequence = ++refreshSequence.current;
    try {
      const response = await fetch("/api/delivery/jobs", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load delivery jobs.");
      if (sequence < lastAppliedRefresh.current) return;
      lastAppliedRefresh.current = sequence;
      setJobs({...data,upcoming:data.upcoming||[]});
      if ("serviceWorker" in navigator && (!data.area?.online || data.area?.pickupsOpen === false ||
          ![...data.available, ...data.assigned.filter((j:DeliveryJob)=>j.deliveryStatus==="ASSIGNED")]
            .some((j:DeliveryJob)=>j.orderStatus==="READY_FOR_PICKUP"&&!j.isUpcoming))) {
        void navigator.serviceWorker.getRegistration().then(reg=>reg?.getNotifications({tag:"asap-ready"}))
          .then(notes=>notes?.forEach(note=>note.close())).catch(()=>{});
      }
      assignedJobs.current=data.assigned||[];
      const offers=[...(data.available||[]),...(data.assigned||[]).filter((job:DeliveryJob)=>job.deliveryStatus==="ASSIGNED"),...(data.upcoming||[])];
      const requestedId=!requestedOfferHandled.current?new URLSearchParams(window.location.search).get("offer"):null;
      const requested=requestedId?offers.find((job:DeliveryJob)=>job.orderId===requestedId):null;
      requestedOfferHandled.current=true;
      setLastCheck(Date.parse(data.asOf)||Date.now());
      const previous=new Set(seen.current);
      if(!data.area?.online)seen.current.clear();
      const eligible:DeliveryJob[]=offers;
      setOffer(current=>nextOffer(eligible,current,requested||undefined,previous,!!data.area?.online,data.area?.pickupsOpen!==false));
      setMessage("");
    } catch (error) {
      if(sequence < lastAppliedRefresh.current)return;
      lastAppliedRefresh.current=sequence;
      setJobs(current=>({...current,available:[],upcoming:[],area:current.area?{...current.area,online:false}:undefined}));
      setOffer(null);
      setMessage(error instanceof Error ? error.message : "Could not load delivery jobs.");
    } finally {
      setLoading(false);
    }
  }, [setOffer]);

  useEffect(() => {
    const firstLoad = window.setTimeout(() => { void refresh(); }, 0);
    return () => {
      window.clearTimeout(firstLoad);
      if (watchId.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
    };
  }, [refresh]);

  useIncomingRefresh(refresh,!!jobs.area?.online&&!busyId);
  useEffect(()=>{const dialog=modal.current;if(offer&&!dialog?.open)dialog?.showModal();if(!offer&&dialog?.open)dialog.close();},[offer]);
  useEffect(()=>{
    const openOffer=(event:Event)=>{const id=(event as CustomEvent<string>).detail;const job=[...jobs.available,...jobs.upcoming,...jobs.assigned.filter(item=>item.deliveryStatus==="ASSIGNED")].find(item=>item.orderId===id);if(job){setOfferError("");setOffer(job);}else setMessage("The delivery changed. Refresh your offers.");};
    window.addEventListener("paustik-open-delivery-offer",openOffer);return()=>window.removeEventListener("paustik-open-delivery-offer",openOffer);
  },[jobs]);
  useEffect(()=>{
    const reveal=(id:string|null)=>{
      if(!id)return;
      setRouteStage("all");setWorkView("active");setPaymentView("all");
      const job=[...jobs.assigned,...(jobs.planned??[])].find(item=>item.deliveryId===id);
      const card=job?document.getElementById("job-"+job.deliveryId):null;
      if(job){requestAnimationFrame(()=>{const target=card??document.getElementById("job-"+job.deliveryId);if(target){target.tabIndex=-1;target.scrollIntoView({behavior:"smooth",block:"center"});target.focus({preventScroll:true});}});}
      else setMessage(copy("This delivery changed. Refresh your route.","यह डिलीवरी बदल गई है। अपना रूट रीफ़्रेश करें।","ଏହି ଡେଲିଭରି ବଦଳିଛି। ନିଜ ରୁଟ୍ ରିଫ୍ରେଶ୍ କରନ୍ତୁ।"));
    };
    const openDelivery=(event:Event)=>reveal((event as CustomEvent<string>).detail);
    window.addEventListener("paustik-open-assigned-delivery",openDelivery);
    if(!loading&&!requestedDeliveryHandled.current){requestedDeliveryHandled.current=true;reveal(new URLSearchParams(window.location.search).get("delivery"));}
    return()=>window.removeEventListener("paustik-open-assigned-delivery",openDelivery);
  // Language changes refresh the listener without moving the rider's current card again.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[jobs,loading,language]);
  async function availability(online:boolean){
    setAreaBusy(true);setAreaMessage("");
    try{
      const r=await fetch("/api/delivery/availability",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(online?{isAvailable:true,useSavedPin:true,radiusKm:jobs.area?.radiusKm||25,mealCapacity:jobs.capacity?.vehicleCapacity??mealCapacity,consent:true}:{isAvailable:false})});
      const d=await r.json();if(!r.ok)throw new Error(d.error||"Availability could not save.");await refresh();
    }catch(e){setAreaMessage(e instanceof Error?e.message:"Availability could not save.");}finally{setAreaBusy(false);}
  }
  async function reviewBatch() {
    setMessage("");
    try {
      const response=await fetch("/api/delivery/batch-preview",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({deliveryIds:selectedJobs})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error);
      setBatchPreview(data);
    } catch(cause) { setBatchPreview(null);setMessage(cause instanceof Error?cause.message:"Batch could not be reviewed."); }
  }
  async function claim(job: DeliveryJob, ids?: string[]) {
    setBusyId(job.deliveryId);
    setMessage("");
    setOfferError("");
    try {
      const response = await fetch("/api/delivery/jobs", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(job.deliveryStatus==="UPCOMING" ? {reserveOrderId:job.orderId} : ids ? { deliveryIds: ids,expectedPaise:Math.round((batchPreview?.estimate??0)*100) } : { deliveryId: job.deliveryId,expectedPaise:Math.round(job.estimatedPay*100) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not accept this delivery.");
      setOffer(null);setSelectedJobs([]);window.dispatchEvent(new Event("paustik-income-updated"));
      await refresh();
      setMessage((data.planned ? greet("ACCEPTED")+" "+time(job.scheduledFor) : job.deliveryStatus==="PLANNED"?copy("Pickup started","पिकअप शुरू","ପିକଅପ୍ ଆରମ୍ଭ"):greet("ACCEPTED")) + (ids?.length ? " "+copy("Collect each order before starting the route.","रूट शुरू करने से पहले हर ऑर्डर लें।","ଯାତ୍ରା ପୂର୍ବରୁ ପ୍ରତ୍ୟେକ ଅର୍ଡର ନିଅନ୍ତୁ।") : ""));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not accept this delivery.");
      setOfferError(error instanceof Error ? error.message : "Could not accept this delivery.");
    } finally {
      setBusyId("");
    }
  }

  async function reopen(orderId:string){
    setBusyId(orderId);
    try{
      const response=await fetch("/api/delivery/offers/decline",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderId,reopen:true})});
      const data=await response.json();
      await refresh();
      setMessage(response.ok?"Check available deliveries and accept if still open.":data.error);
    }catch{setMessage("Refresh to check the offer again.");}finally{setBusyId("");}
  }
  async function decline(job:DeliveryJob){
    setBusyId(job.deliveryId);setOfferError("");
    try{
      const r=await fetch("/api/delivery/offers/decline",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderId:job.orderId})});
      const data=await r.json();if(!r.ok)throw new Error(data.error||"Could not decline this offer.");
      setOffer(null);setSelectedJobs(current=>current.filter(id=>id!==job.deliveryId));setBatchPreview(null);
      await refresh();
      setMessage(copy("Delivery offer declined. The order remains available to other couriers.","डिलीवरी प्रस्ताव अस्वीकार किया। ऑर्डर दूसरे डिलीवरी साथियों के लिए उपलब्ध है।","ଡେଲିଭରି ପ୍ରସ୍ତାବ ଅସ୍ୱୀକାର କରାଗଲା। ଅର୍ଡର ଅନ୍ୟ ଡେଲିଭରି ସାଥୀଙ୍କ ପାଇଁ ଉପଲବ୍ଧ ରହିବ।"));
      window.dispatchEvent(new Event("paustik-notifications-changed"));
    }catch(error){const text=error instanceof Error?error.message:"Could not decline this offer.";setOfferError(text);setMessage(text);}
    finally{setBusyId("");}
  }

  async function advance(job: DeliveryJob, method: "OTP"|"GPS" = "GPS") {
    const next = nextAction[job.deliveryStatus];
    if (!next) return;
    if(next.status==="DELIVERED" && job.paymentStatus!=="CAPTURED"){setMessage("Payment must be verified before completing delivery.");return;}
    setBusyId(job.deliveryId);
    setMessage("");
    try {
      const response = await fetch("/api/delivery/jobs/" + job.deliveryId, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: next.status, method,...(method === "OTP" ? { otp: handoverCodes[job.deliveryId] || "" } : {}) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update the delivery.");
      if (next.status === "DELIVERED") { assignedJobs.current=assignedJobs.current.filter(item=>item.deliveryId!==job.deliveryId); if(!assignedJobs.current.length)stopLocalWatch(); else setWatchingId(assignedJobs.current[0].deliveryId); }
      window.dispatchEvent(new Event("paustik-income-updated"));
      await refresh();
      setMessage(greet("RIDER_"+next.status));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update the delivery.");
    } finally {
      setBusyId("");
    }
  }

  const stopLocalWatch = useCallback(() => {
    if (watchId.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    setMyFix(null);
    setWatchingId("");
    setShareAudience(null);
  }, []);

  const startLocation = useCallback((job: DeliveryJob, audience?: "MOTHER"|"CUSTOMER") => {
    if (!navigator.geolocation) {
      setGpsState("This device cannot provide GPS location.");
      return;
    }
    stopLocalWatch();
    lastSentAt.current = 0;
    setGpsState("Waiting for a precise GPS fix…");
    setWatchingId(job.deliveryId);
    setShareAudience(audience??null);
    const session:number=navigator.geolocation.watchPosition(async (position) => {
      if(watchId.current!==session||Date.now()-lastSentAt.current<8000)return;
      lastSentAt.current = Date.now();
      try {
        const responses = await Promise.all(assignedJobs.current.filter(current => current.deliveryId === job.deliveryId || current.isSharingLocation).map(async current => {
        const response = await fetch("/api/delivery/jobs/" + current.deliveryId + "/location", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ latitude: position.coords.latitude, longitude: position.coords.longitude, accuracyMeters: position.coords.accuracy, sharingConsent: true, ...(audience && current.deliveryId === job.deliveryId ? { shareAudience: audience } : {}) }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "GPS update was not accepted.");
        return data; }));
        if(!responses.length||watchId.current!==session)return;
        setMyFix({id:job.deliveryId,latitude:position.coords.latitude,longitude:position.coords.longitude,at:position.timestamp});
        setGpsState("Location sharing is on · updated " + new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }));
      } catch (error) {
        setGpsState(error instanceof Error ? error.message : "GPS update was not accepted.");
      }
    }, (error) => {
      setGpsState(error.code === error.PERMISSION_DENIED ? "Location permission was declined. Enable it in browser settings to use delivery geofencing." : "Could not read GPS. Move outdoors and try again.");
      stopLocalWatch();
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
    watchId.current=session;
  }, [stopLocalWatch]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try { setAutoResume(localStorage.getItem("paustik-courier-gps-resume-off") !== "1"); } catch { setAutoResume(false); }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!autoResume || watchingId || !navigator.permissions) return;
    try { if (localStorage.getItem("paustik-courier-gps-resume-off") === "1") return; } catch { return; }
    const job = jobs.assigned.find(item => item.isSharingLocation &&
      ["ACCEPTED", "GOING_TO_PICKUP", "PICKED_UP", "OUT_FOR_DELIVERY"].includes(item.deliveryStatus) &&
      !autoAttempted.current.has(item.deliveryId));
    if (!job) return;
    let active = true;
    void navigator.permissions.query({ name: "geolocation" }).then(permission => {
      if (!active || permission.state !== "granted" || watchId.current !== null) return;
      autoAttempted.current.add(job.deliveryId);
      startLocation(job);
    }).catch(() => {});
    return () => { active = false; };
  }, [autoResume, jobs.assigned, watchingId, startLocation]);

  function toggleAutoResume(value: boolean) {
    setAutoResume(value);
    try { if (value) localStorage.removeItem("paustik-courier-gps-resume-off"); else localStorage.setItem("paustik-courier-gps-resume-off", "1"); } catch {}
  }

  async function stopLocation(job: DeliveryJob) {
    assignedJobs.current.forEach(item => autoAttempted.current.add(item.deliveryId));
    stopLocalWatch();
    setGpsState("Stopping location sharing…");
    try {
      const ids = [...new Set([job.deliveryId, ...assignedJobs.current.map(item => item.deliveryId)])];
      const responses = await Promise.all(ids.map(async id => {
        const response = await fetch("/api/delivery/jobs/" + id + "/location", { method: "DELETE" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not stop location sharing.");
      }));
      void responses;
      setGpsState("Location sharing stopped. A fresh fix is required for geofence handover steps.");
      await refresh();
    } catch (error) {
      setGpsState(error instanceof Error ? error.message : "Could not stop location sharing.");
    }
  }

  if (loading) return <WorkspaceState kind="loading" title="Loading delivery board…"/>;
  return <div className="delivery-workspace">
    {jobs.userScope&&<PartnerWorkHighlights role="DELIVERY_AGENT" name={name} locationValue={(jobs.area?.hasPin||jobs.area?.pin)?jobs.area.city:""} locationStatus={jobs.area?.online?"Online":"Offline"} active={jobs.assigned.length} reopenCount={jobs.declined?.filter(d=>d.available).length??0} highlights={riderWorkHighlights(jobs.assigned,jobs.planned??[])} available={jobs.available.length} upcoming={jobs.upcoming.length} workMetrics={[
     {label:"Available offers",value:jobs.available.length,href:"#available-jobs"},
     {label:"Assigned deliveries",value:jobs.assigned.length,href:"#delivery-route",stage:"all"},
     {label:"To pick up",value:jobs.assigned.filter(j=>routeMatch(j.deliveryStatus,"pickup")).length,href:"#delivery-route",stage:"pickup"},
     {label:"To deliver",value:jobs.assigned.filter(j=>routeMatch(j.deliveryStatus,"deliver")).length,href:"#delivery-route",stage:"deliver"}
    ]} onMetric={stage=>{setWorkView("active");setPaymentView("all");setRouteStage(stage)}}/>}
    <ActionRequestQueue title="Start pickup" items={offer?[]:(jobs.planned??[]).filter(j=>j.orderStatus==="READY_FOR_PICKUP"&&jobs.area?.online).map(j=>({id:"pickup:"+j.deliveryId,title:"Start pickup",detail:j.pickup+" → "+j.dropoff,meta:time(j.scheduledFor),actions:[{label:"Start pickup",primary:true,run:()=>void claim(j)}]}))} busy={!!busyId} error={message}/>
    {!!jobs.available.length&&<section className="pk-action-queue" aria-label={copy("Delivery requests","डिलीवरी अनुरोध","ଡେଲିଭରି ଅନୁରୋଧ")}><header><h2>{copy("Delivery requests","डिलीवरी अनुरोध","ଡେଲିଭରି ଅନୁରୋଧ")} <span>{jobs.available.length}</span></h2></header><ol>{jobs.available.map((j,i)=><li key={j.deliveryId}><button type="button" className="pk-action-row" disabled={!!busyId} onClick={()=>{setOfferError("");setOffer(j)}}><span className="pk-action-number">{i+1}</span><span><strong>{j.pickup} → {j.dropoff}</strong><small>{time(j.scheduledFor)} · {incomeMoney(j.estimatedPay)}</small></span><span aria-hidden="true">›</span></button></li>)}</ol></section>}
    <div className="pk-rider-toolbar"><ManualRefreshButton className="pk-partner-refresh" label="Refresh jobs" refresh={async()=>{seen.current.clear();await refresh();}}/><details className="pk-partner-tools"><summary><UiText text="More"/> <span aria-hidden="true">›</span></summary><nav aria-label="ASAP Delivery"><a href="#declined-offers"><AppIcon name="jobs"/><UiText text="Declined deliveries"/></a><a href="#scheduled-deliveries"><AppIcon name="calendar"/><UiText text="Scheduled deliveries"/></a><a href="#asap-deliveries"><AppIcon name="meal"/><UiText text="Home tiffins"/></a><a href="#school-deliveries"><AppIcon name="school"/>SCOFOO</a><a href="#rider-feedback"><AppIcon name="people"/><UiText text="Feedback"/></a></nav></details></div>
    {message && <p className="workspace-message" role="status"><UiText text={message}/></p>}
    <section className="courier-status-bar"><div><span className="courier-online-dot" data-online={jobs.area?.online?"true":"false"}/><strong><UiText text={areaBusy?"Updating…":jobs.area?.online?"Online":"Offline"}/></strong><small>{(jobs.area?.hasPin || jobs.area?.pin)?<>{jobs.area.city} · <UiText text="Pickup search · {count} km" values={{count:jobs.area.radiusKm}}/></>:copy("Save a pickup area in Settings.","सेटिंग्स में पिकअप क्षेत्र सहेजें।","ସେଟିଂସ୍‌ରେ ପିକ୍‌ଅପ୍ ଅଞ୍ଚଳ ସେଭ୍ କରନ୍ତୁ।")}</small></div><div className="courier-status-actions">{jobs.area?.online?<button type="button" className="button button-small" disabled={areaBusy} onClick={()=>void availability(false)}><UiText text="Go offline"/></button>:(jobs.area?.hasPin || jobs.area?.pin)?<button type="button" className="button button-small" disabled={areaBusy} onClick={()=>void availability(true)}>{copy("Go online","ऑनलाइन जाएँ","ଅନ୍‌ଲାଇନ୍ ହୁଅନ୍ତୁ")}</button>:null}<Link href="/account/settings#delivery-preferences"><UiText text="Settings"/> →</Link></div>{areaMessage&&<p role="status"><UiText text={areaMessage}/></p>}</section>
    {!!jobs.planned?.length&&<section className="dashboard-card">
      <h2>{copy("My planned deliveries","मेरी तय डिलीवरी","ମୋ ଯୋଜିତ ଡେଲିଭରି")} · {jobs.planned.length}</h2>
      <div className="workspace-record-list">{jobs.planned.map(job=><article id={"job-"+job.deliveryId} key={job.deliveryId}>
       <strong>{job.pickup} → {job.dropoff}</strong>
       <p>{copy("Deliver by","डिलीवरी समय","ଡେଲିଭରି ସମୟ")} · {time(job.scheduledFor)}</p>
       <small><UiText text="Reminder"/> · {time(new Date(Date.parse(job.scheduledFor)-MEAL_DELIVERY_REMINDER_MINUTES*60_000).toISOString())} · {incomeMoney(job.estimatedPay)}</small>
       {job.orderStatus==="READY_FOR_PICKUP"?<button className="button" disabled={!!busyId||!jobs.area?.online} onClick={()=>void claim(job)}>{copy("Start pickup","पिकअप शुरू करें","ପିକଅପ୍ ଆରମ୍ଭ କରନ୍ତୁ")}</button>:<p>{copy("Waiting for the kitchen to mark it ready","रसोई में तैयार होने की प्रतीक्षा है","ରୋଷେଇଘର ପ୍ରସ୍ତୁତ କରିବାକୁ ଅପେକ୍ଷା")}</p>}
       <DeliveryReleaseForm deliveryId={job.deliveryId} onComplete={async()=>{window.dispatchEvent(new Event("paustik-notifications-changed"));await refresh();}}/>
      </article>)}</div>
    </section>}
    {reminders.map(j=><p key={j.deliveryId} role="status" className="workspace-message">🔔 {copy("Delivery reminder","डिलीवरी अनुस्मारक","ଡେଲିଭରି ସ୍ମାରକ")} · {j.dropoff} · {time(j.scheduledFor)}</p>)}
    <section className="delivery-jobs-grid" id="delivery-jobs" tabIndex={-1} aria-label={copy("Delivery orders","डिलीवरी ऑर्डर","ଡେଲିଭରି ଅର୍ଡର")}>
      <article className="dashboard-card">
        <div className="workspace-section-heading"><div><h2 id="delivery-route"><UiText text={workView==="active"?"Assigned deliveries":"Delivery history"}/></h2></div>{workView==="active"&&<span className="customer-count">{assignedVisible.length}</span>}</div>
        <PartnerOrderBrowser role="DELIVERY_AGENT" rows={jobs.assigned} view={workView} change={v=>{setRouteStage("all");setWorkView(v)}} paid={paymentView} onPaid={setPaymentView}/>
        <div className="pk-open-work" hidden={workView!=="active"}>
        <nav className="ops-grid pk-partner-stage-filters" aria-label="Delivery stage">{[["all","All"],["pickup","To pick up"],["deliver","To deliver"]].map(([stage,label])=><button key={stage} type="button" aria-pressed={stage===routeStage} onClick={()=>setRouteStage(stage)}><strong>{routeRows.filter(j=>routeMatch(j.deliveryStatus,stage)).length}</strong><UiText text={label}/></button>)}</nav>
        {assignedVisible.length ? <div className="workspace-record-list">{assignedVisible.map((job) => {
          const next = nextAction[job.deliveryStatus];
          const pickup=["ASSIGNED","ACCEPTED","GOING_TO_PICKUP"].includes(job.deliveryStatus);
          const pin=(pickup?job.pickupNavigation:job.dropoffNavigation)?.trim().replace(/\s*,\s*/,",");
          const coords=pin?.match(/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/);
          const target=coords?{latitude:Number(coords[1]),longitude:Number(coords[2])}:null;
          const audience = job.deliveryStatus==="GOING_TO_PICKUP"?"MOTHER":job.deliveryStatus==="OUT_FOR_DELIVERY"?"CUSTOMER":null;
          return <article id={"job-"+job.deliveryId} key={job.deliveryId}>
            <strong>{copy("Agreed delivery time","तय डिलीवरी समय","ସହମତ ଡେଲିଭରି ସମୟ")} · {time(job.scheduledFor)}</strong>
            <OrderBadge payment status={job.paymentStatus??""}/>
            <DeliveryPaymentQr mealName={job.items.join(" · ")} orderNumber={job.orderNumber} orderId={job.orderId} paid={job.paymentStatus==="CAPTURED"} due={job.cashPaise??0} ready={job.deliveryStatus==="OUT_FOR_DELIVERY"} refresh={refresh}/>
            <div className="workspace-record-head"><strong>{job.orderNumber}</strong><span className="customer-status customer-status-active"><UiText text={job.deliveryStatus.toLowerCase().replaceAll("_", " ")}/></span></div>
            {job.deliveryStatus !== "ASSIGNED" && <OrderCalls role="DELIVERY_AGENT" key={"calls-"+job.orderId+job.deliveryStatus} orderId={job.orderId} status={job.orderStatus}/>} <p>{job.items.join(", ")}</p><strong className="courier-job-pay">{incomeMoney(job.estimatedPay)} {copy("Gross fare estimate","सकल किराया अनुमान","ମୋଟ ଭଡ଼ା ଆକଳନ")}</strong>{job.extraLimit!==undefined&&<ExtraPay id={job.deliveryId} max={job.extraLimit} state={job.extraState} refresh={async()=>{await refresh()}}/>}<small><UiText text="Pickup:"/>{job.pickup} <UiText text="· Drop-off:"/>{job.dropoff}</small>
            <OrderMilestonesPanel status={job.orderStatus}/>{["GOING_TO_PICKUP","OUT_FOR_DELIVERY"].includes(job.deliveryStatus)&&<OrderPhotos key={job.orderId+job.deliveryStatus} orderId={job.orderId} writable initiallyOpen courier/>}
            <div className="delivery-pin-status"><span><UiText text={job.pickupPinned ? "Pickup geofence ready" : "Pickup pin missing"}/></span><span><UiText text={job.dropoffPinned ? "Drop-off geofence ready" : "Drop-off pin missing"}/></span></div>
            {target&&validMapPoint(target)&&!(watchingId===job.deliveryId&&myFix?.id===job.deliveryId)&&
              <DestinationPreview key={job.deliveryId+":"+job.deliveryStatus} point={target} pickup={pickup} label={pickup?copy("View pickup map","पिकअप का नक्शा","ପିକଅପ୍ ମାନଚିତ୍ର"):copy("View delivery map","डिलीवरी का नक्शा","ଡେଲିଭରି ମାନଚିତ୍ର")}/>}
            <div className="delivery-location-actions">
              {job.deliveryStatus==="ASSIGNED"&&(job.orderStatus==="READY_FOR_PICKUP"?<SlideAction label="Accept delivery" disabled={Boolean(busyId)||jobs.area?.pickupsOpen===false||!jobs.area?.online} onConfirm={()=>void claim(job)}/>:<p>{copy("Accept now and collect when the kitchen is ready.","अभी स्वीकार करें और तैयार होने पर लें।","ଏବେ ଗ୍ରହଣ କରନ୍ତୁ ଓ ପ୍ରସ୍ତୁତ ହେଲେ ନିଅନ୍ତୁ।")}</p>)}{job.deliveryStatus==="ASSIGNED"&&<SlideAction label="Decline" reverse disabled={Boolean(busyId)} onConfirm={()=>void decline(job)}/>}{job.deliveryStatus === "ACCEPTED" && <button type="button" className="button button-quiet" onClick={() => advance(job)} disabled={busyId === job.deliveryId}><UiText text={busyId === job.deliveryId ? "Saving…" : "Head to pickup"}/></button>}
            {next && ["GOING_TO_PICKUP","OUT_FOR_DELIVERY"].includes(job.deliveryStatus) ? <div className="courier-handover"><label><UiText text={job.deliveryStatus==="GOING_TO_PICKUP"?"Kitchen pickup code":"Customer delivery code"}/><input aria-label={job.orderNumber+" handover code"} inputMode="numeric" autoComplete="one-time-code" maxLength={12} value={handoverCodes[job.deliveryId]||""} onChange={e=>setHandoverCodes(current=>({...current,[job.deliveryId]:e.target.value.replace(/[०-९]/g,d=>String(d.charCodeAt(0)-0x0966)).replace(/[୦-୯]/g,d=>String(d.charCodeAt(0)-0x0b66)).replace(/\D/g,"").slice(0,6)}))}/></label><button type="button" className="button" disabled={busyId===job.deliveryId||!/^\d{6}$/.test(handoverCodes[job.deliveryId]||"")} onClick={()=>void advance(job,"OTP")}><UiText text="Verify code &"/> <UiText text={job.deliveryStatus==="GOING_TO_PICKUP"?"collect":"complete"}/></button>{(job.deliveryStatus==="GOING_TO_PICKUP"||jobs.dispatch?.allowGpsHandover)&&<button type="button" className="button button-quiet" disabled={busyId===job.deliveryId} onClick={()=>void advance(job,"GPS")}><UiText text="Confirm using nearby GPS"/></button>}</div> : next && job.deliveryStatus !== "ACCEPTED" && <button type="button" className="button button-small" onClick={() => advance(job)} disabled={busyId === job.deliveryId}><UiText text={busyId === job.deliveryId ? "Saving…" : next.label}/></button>}
            {pickup && job.pickupNavigation && <a className="button button-quiet" href={`https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination: job.pickupNavigation, dir_action: "navigate", travelmode:"driving" })}`} target="_blank" rel="noopener noreferrer">{copy("Directions in Google Maps","Google Maps में रास्ता","Google Maps ରେ ରାସ୍ତା")}</a>}
              {!pickup && job.dropoffNavigation && <a className="button button-quiet" href={`https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination: job.dropoffNavigation, dir_action: "navigate", travelmode:"driving" })}`} target="_blank" rel="noopener noreferrer">{copy("Directions in Google Maps","Google Maps में रास्ता","Google Maps ରେ ରାସ୍ତା")}</a>}
            </div>
            <small><UiText text="Opening a route shares its destination with Google Maps. Confirm the address before travelling. Navigation does not mark pickup or delivery complete. Keep Paustik open for location updates; background tracking may pause."/></small>
            {job.deliveryStatus !== "DELIVERED" && <div className="delivery-location-actions">
              {audience&&<div className="delivery-route-consent"><p><UiText text={audience==="MOTHER"?"Share your live position with this kitchen during pickup only.":"Share your live position with this customer during delivery only."}/></p><small><UiText text="The recipient can see the route and open directions in Google Maps. Sharing stops at handover, when you revoke access, or when GPS becomes stale. Keep Paustik open."/></small></div>}
              {watchingId!==job.deliveryId||audience&&shareAudience!==audience?<button type="button" className="button" onClick={()=>startLocation(job,audience??undefined)}><UiText text={audience?"Start live route sharing":job.isSharingLocation?"Resume location sharing":"Start location sharing"}/></button>:<small role="status"><UiText text={audience?"Live route sharing active":"Location sharing is on"}/></small>}
              {watchingId===job.deliveryId||job.isSharingLocation?<button type="button" className="button button-quiet" onClick={()=>stopLocation(job)}><UiText text="Stop sharing"/></button>:null}
              {watchingId===job.deliveryId&&myFix?.id===job.deliveryId&&<LiveDeliveryMap rider={myFix} dropoff={target&&validMapPoint(target)?target:null} destinationLabel={pickup?"Kitchen pickup":"Drop-off"}/>}
              {watchingId === job.deliveryId && <small>{gpsState || "Waiting for GPS…"}</small>}
            </div>}

            {job.deliveryStatus!=="ASSIGNED"&&<DeliveryReleaseForm deliveryId={job.deliveryId} collected={["PICKED_UP","OUT_FOR_DELIVERY"].includes(job.deliveryStatus)} arranged={jobs.capacity?.arrangedBulk} onComplete={async released=>{if(released&&watchingId===job.deliveryId)stopLocalWatch();setSelectedJobs(current=>current.filter(id=>id!==job.deliveryId));window.dispatchEvent(new Event("paustik-notifications-changed"));await refresh();}}/>}
          </article>;
        })}</div> : jobs.assigned.length?<p role="status"><UiText text="No matching orders"/></p>:<div className="customer-empty-state"><strong><UiText text="No delivery assigned"/></strong><span><UiText text="Accept a job when you are ready to take it."/></span></div>}
        </div>
      </article>
      <article className="dashboard-card">
        <div className="workspace-section-heading"><div><h2 id="available-jobs"><UiText text="Available deliveries"/></h2></div><span className="customer-count">{jobs.available.length}</span></div>
        <p className="pk-offer-instructions"><small>{copy("Review the fare for each offer before accepting.","स्वीकार करने से पहले हर ऑफ़र का किराया देखें।","ଗ୍ରହଣ ପୂର୍ବରୁ ପ୍ରତି ଅଫରର ଭଡ଼ା ଦେଖନ୍ତୁ।")}</small></p><p className="pk-offer-instructions"><UiText text="Meals selected"/>: {selectedMeals} / {remainingMeals} · <UiText text="Maximum five meals per trip"/></p>{selectedJobs.length>0&&<button className="button" type="button" disabled={Boolean(busyId)} onClick={()=>void reviewBatch()}><UiText text="Review collection batch ·"/>{selectedJobs.length} <UiText text="orders"/></button>}{batchPreview&&JSON.stringify(batchPreview.deliveryIds)===JSON.stringify(selectedJobs)&&<div className="courier-batch-summary"><h3><UiText text="Review your route before accepting"/></h3><p>{batchPreview.meals} <UiText text="meal units · Additional estimated earnings"/>{incomeMoney(batchPreview.estimate)}</p><ol>{batchPreview.route.map((stop,index)=><li key={index}>{stop.kind} · {stop.orderNumber} · {stop.area}</li>)}</ol><SlideAction label="Accept reviewed batch" disabled={Boolean(busyId)} onConfirm={()=>{const job=jobs.available.find(j=>j.deliveryId===selectedJobs[0]);if(job)void claim(job,selectedJobs);}}/></div>}{jobs.available.length ? <div className="workspace-record-list">{jobs.available.map((job) => <article key={job.deliveryId}>
          <label className="batch-select"><input type="checkbox" checked={selectedJobs.includes(job.deliveryId)} disabled={Boolean(busyId)||(!selectedJobs.includes(job.deliveryId)&&(selectedJobs.length+(jobs.capacity?.activeOrders??0) >= (jobs.capacity?.maxOrders ?? MAX_BATCH_ORDERS)||selectedMeals+(job.mealCount??1)>remainingMeals))} onChange={e=>setSelectedJobs(current=>e.target.checked?[...current,job.deliveryId]:current.filter(id=>id!==job.deliveryId))}/> <UiText text="Add to collection batch"/></label><div className="workspace-record-head"><strong>{job.orderNumber}</strong><span className="customer-status customer-status-active"><UiText text={job.preferredOfferUntil?"Kitchen requested you":"Ready for pickup"}/></span></div>
          <p>{job.items.join(", ")}</p>{!!job.cashPaise&&<p><UiText text="Pay later"/> · {incomeMoney(job.cashPaise/100)}</p>}<strong className="courier-job-pay">{incomeMoney(job.estimatedPay)} {copy("Gross fare estimate","सकल किराया अनुमान","ମୋଟ ଭଡ଼ା ଆକଳନ")}</strong><small><UiText text="Pickup:"/>{job.pickup} <UiText text="· Drop-off:"/>{job.dropoff}</small>
          <div className="delivery-job-actions">
            <button className="button button-quiet" type="button" onClick={()=>{setOfferError("");setOffer(job);}}><UiText text="View details"/></button>
            <SlideAction label={busyId===job.deliveryId?"Accepting…":"Accept delivery"} disabled={Boolean(busyId)} onConfirm={()=>void claim(job)}/><SlideAction label="Decline" reverse disabled={Boolean(busyId)} onConfirm={()=>void decline(job)}/>
          </div>
        </article>)}</div> : <div className="customer-empty-state"><strong><UiText text="No ready jobs nearby"/></strong><span><UiText text={!jobs.area?.online?"Go online with your location to receive offers.":"No unassigned orders are ready within your saved area."}/></span></div>}
      </article>
    </section>
    <details className="pk-rider-preferences dashboard-card"><summary><UiText text="Settings"/> · <UiText text="Enable delivery sound"/></summary>
    {jobs.riderCode&&<div className="dashboard-card"><ContactId code={jobs.riderCode}/></div>}

    <DeliveryChimeControl chime={chime}/>

    <label className="delivery-gps-preference"><input type="checkbox" checked={autoResume} onChange={event => toggleAutoResume(event.target.checked)}/><UiText text="Resume previously allowed GPS sharing for active deliveries"/></label>
    </details>
    <div id="rider-income"><PartnerIncomePanel role="DELIVERY_AGENT" compact/></div>

    <section id="declined-offers" className="dashboard-card"><h2><UiText text="Declined deliveries"/> · {jobs.declined?.length??0}</h2>
      <p><UiText text="Review previously declined offers if they are still available. An offer may become unavailable after another rider accepts it."/></p>
      {!jobs.declined?.length&&<p role="status"><UiText text="No declined deliveries yet."/></p>}
      {jobs.declined?.map(item=><article key={item.orderId}><strong>{item.orderNumber??<UiText text="Delivery offer"/>}</strong><p>{new Date(item.declinedAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST · {item.available?
        <button type="button" className="button" disabled={!!busyId} onClick={()=>reopen(item.orderId)}><UiText text="Review offer again"/></button>:<UiText text="Unavailable"/>}</p></article>)}
    </section>
    <section className="dashboard-card courier-scheduled-panel" id="scheduled-deliveries"><div className="workspace-section-heading"><h2><UiText text="Scheduled & preparing deliveries"/></h2><span className="customer-count">{jobs.upcoming.length}</span></div>{jobs.upcoming.length>0&&<p>{<UiText text="Accept ahead of time. Reminder window: {minutes} minutes before delivery." values={{minutes:MEAL_DELIVERY_REMINDER_MINUTES}}/>}</p>}{!jobs.upcoming.length&&<p className="courier-scheduled-empty"><UiText text="No scheduled deliveries yet. Published menus become jobs only after a customer books."/></p>}<div className="workspace-record-list">{jobs.upcoming.map(job=><article key={job.orderId}><div className="workspace-record-head"><strong>{job.pickup}</strong><b className="courier-job-pay">{incomeMoney(job.estimatedPay)} <UiText text="estimate"/></b></div><small>{new Date(job.scheduledFor).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} <UiText text="IST ·"/>{job.orderStatus.toLowerCase().replaceAll("_"," ")}</small><button className="plain-button" onClick={()=>{setOfferError("");setOffer(job);}}><UiText text="View upcoming offer"/></button></article>)}</div></section>
    <section className="courier-school-card"><span className="courier-school-icon" aria-hidden="true"><AppIcon name="school"/></span><div><strong>ASAP Delivery · SCOFOO</strong><p>{copy("Dedicated home-to-school tiffin pickups.","घर से स्कूल टिफिन के लिए अलग पिकअप।","ଘରୁ ସ୍କୁଲ୍ ଟିଫିନ୍ ପାଇଁ ଅଲଗା ପିକ୍‌ଅପ୍।")}</p></div><Link className="button button-quiet" href="#school-deliveries">{copy("School pickups →","स्कूल पिकअप →","ସ୍କୁଲ୍ ପିକ୍‌ଅପ୍ →")}</Link></section>
    {Boolean(jobs.capacity?.activeOrders)&&<section className="courier-batch-summary"><h2><UiText text="Your collection batch"/></h2>{jobs.capacity?.arrangedBulk ? <p><UiText text="Arranged bulk delivery ·"/>{jobs.capacity.activeMeals} <UiText text="meal units · use the vehicle agreed with operations."/></p> : <><p>{jobs.capacity?.activeOrders??0}  / {jobs.capacity?.maxOrders ?? MAX_BATCH_ORDERS} <UiText text="orders"/> · {jobs.capacity?.activeMeals??0} / {jobs.capacity?.mealCapacity??mealCapacity} <UiText text="meal units"/></p><p><UiText text="Collect all orders first. Nearby pickups and drop-offs must fit a 2 km cluster and a 30-minute delivery window."/></p></>}<ol>{jobs.route?.map((stop,index)=><li key={stop.kind+stop.id}>{index+1}. <UiText text={stop.kind==="PICKUP"?"Collect":"Deliver"}/> · {jobs.assigned.find(job=>job.deliveryId===stop.id)?.orderNumber}</li>)}</ol></section>}
    <dialog ref={modal} className="delivery-offer-dialog" onCancel={e=>{if(busyId || (offer && !offer.isUpcoming && jobs.area?.pickupsOpen!==false))e.preventDefault();else {if(offer)seen.current.add(offer.orderId);setOffer(null);}}} aria-labelledby="delivery-offer-title">{offer&&<>
      {(offer.isUpcoming||jobs.area?.pickupsOpen===false)&&<button className="offer-close" type="button" aria-label="Close delivery offer" disabled={Boolean(busyId)} onClick={()=>{seen.current.add(offer.orderId);setOffer(null)}}>×</button>}
      <div className="pk-offer-heading"><div><span className="eyebrow"><UiText text={offer.preferredOfferUntil?"Kitchen requested you":offer.isUpcoming?"New nearby order":"Ready for pickup"}/></span><h2 id="delivery-offer-title"><UiText text={offer.isUpcoming?"An upcoming delivery nearby":"New delivery request"}/></h2></div><strong className="offer-pay">{incomeMoney(offer.estimatedPay)}<small>{copy("Gross fare estimate","सकल किराया अनुमान","ମୋଟ ଭଡ଼ା ଆକଳନ")}</small></strong></div>
      <div className="pk-offer-route"><div><AppIcon name="route"/><span><strong>{offer.pickup}</strong><small><UiText text="Pickup:"/> {offer.service}</small></span></div><div><AppIcon name="route"/><span><strong>{offer.dropoff}</strong><small><UiText text="Drop-off area:"/></small></span></div></div>
      <div className="pk-offer-time"><small>{time(offer.scheduledFor)}</small><small>{offer.routeDistanceKm===null?copy("Distance not available","दूरी उपलब्ध नहीं","ଦୂରତା ଉପଲବ୍ଧ ନାହିଁ"):offer.routeDistanceKm.toFixed(1)+copy(" km estimate"," किमी अनुमान"," କିମି ଆକଳନ")}</small></div>
      <details className="pk-offer-info"><summary>{copy("Delivery details","डिलीवरी का विवरण","ଡେଲିଭରି ବିବରଣୀ")}</summary><small>{new Date(offer.scheduledFor).toLocaleString(language==="or"?"or-IN":language==="hi"?"hi-IN":"en-IN",{timeZone:"Asia/Kolkata"})} <UiText text="IST"/> · {offer.routeDistanceKm!==null&&offer.routeDistanceKm.toFixed(1)+copy(" km straight-line estimate"," किमी सीधी दूरी का अनुमान"," କିମି ସିଧା ଦୂରତା ଆକଳନ")}<UiText text=". Final route and settlement can differ."/></small></details>
      {offer.isUpcoming&&<p>{copy("Accept now and collect when the kitchen is ready.","अभी स्वीकार करें और तैयार होने पर लें।","ଏବେ ଗ୍ରହଣ କରନ୍ତୁ ଓ ପ୍ରସ୍ତୁତ ହେଲେ ନିଅନ୍ତୁ।")}</p>}
      {offer.isUpcoming&&<p>🔔 {copy("Reminder","अनुस्मारक","ସ୍ମାରକ")} · {time(new Date(Date.parse(offer.scheduledFor)-MEAL_DELIVERY_REMINDER_MINUTES*60_000).toISOString())}</p>}
      {!chime.ready && chime.enabled && <button type="button" className="button button-quiet" onClick={()=>void chime.preview(offer.service==="Homemade product"?"product":"meal")}><UiText text="Enable delivery sound"/></button>}
      {offerError&&<p role="alert" className="offer-response-error">{offerError}</p>}
      <div className="delivery-offer-actions"><SlideAction label={busyId===offer.deliveryId?"Saving…":"Accept delivery"} disabled={Boolean(busyId)||!jobs.area?.online} onConfirm={()=>void claim(offer)}/><SlideAction label="Decline" reverse disabled={Boolean(busyId)} onConfirm={()=>void decline(offer)}/></div>
      <small>{copy("Decline skips this order for you. It does not cancel the customer's order.","अस्वीकार करने पर यह ऑर्डर आपको नहीं दिखेगा। ग्राहक का ऑर्डर रद्द नहीं होगा।","ଅସ୍ୱୀକାର କଲେ ଏହି ଅର୍ଡର ଆପଣଙ୍କୁ ଆଉ ଦେଖାଯିବ ନାହିଁ। ଗ୍ରାହକଙ୍କ ଅର୍ଡର ବାତିଲ ହେବ ନାହିଁ।")}</small>
    </>}</dialog>
    <section className="delivery-privacy-note"><strong><UiText text="GPS is opt-in."/></strong> <UiText text="Paustik shows a fresh location only to the selected kitchen or customer during the correct delivery leg. Road directions may share the displayed pins with Google Maps. Sharing ends at handover, revocation or stale GPS."/></section>
    


    <p className="dashboard-banner"><UiText text="Pickup GPS uses 150 m. Delivery GPS uses the operations setting, normally 100 m. Handover codes work when GPS is unavailable. Contact operations for a recorded exception."/></p>
  </div>;
}

function DestinationPreview({point,pickup,label}:{point:{latitude:number;longitude:number};pickup:boolean;label:string}) {
  const [open,setOpen]=useState(false);
  return <details className="order-tracking" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary style={{minHeight:44,cursor:"pointer",alignContent:"center"}}>{label}</summary>
    {open&&<LiveDeliveryMap rider={null} dropoff={point} destinationLabel={pickup?"Kitchen pickup":"Drop-off"}/>}
  </details>;
}
