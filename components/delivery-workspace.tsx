"use client";
import {DeliveryReleaseForm} from "@/components/delivery-release-form";
import {OrderStrip} from "./order-strip";
import {ExtraPay} from "./extra-pay";
import {nextOffer,dueSoon} from "@/lib/rider-inbox";
import {useOrderGreeting} from "@/components/order-greeting";

import { OrderCalls } from "@/components/order-calls";
import Link from "next/link";
import { DeliveryChimeControl, useDeliveryChime, useUpcomingChime, useOfferRing } from "@/components/delivery-chime";
import {AppIcon} from "@/components/app-icon";
import { PartnerIncomePanel } from "@/components/partner-income-panel";
import { incomeMoney, type EstimatePolicy } from "@/lib/earnings-estimates";
import { UiText,useUiLanguage } from "@/components/ui-language";
import { useCallback, useEffect, useRef, useState } from "react";

type DeliveryJob = {
  service?:string;estimatedPay:number;routeDistanceKm:number|null;alertAt:string;isUpcoming?:boolean;
  extraLimit?:number;extraState?:string;cashPaise?:number; deliveryId: string; orderId: string; orderNumber: string; deliveryStatus: string; orderStatus: string;
  trackingReference: string | null; pickup: string; dropoff: string; items: string[]; scheduledFor: string;
  pickupPinned: boolean; dropoffPinned: boolean; isSharingLocation: boolean;
  pickupNavigation: string | null; dropoffNavigation: string | null;
};
type Jobs = { planned?:DeliveryJob[]; available: DeliveryJob[]; assigned: DeliveryJob[]; upcoming:DeliveryJob[];userScope?:string;area?:{online:boolean;city:string;radiusKm:number;pin?:{latitude:number;longitude:number}|null;pickupsOpen?:boolean};zones?:{id:string;name:string;locality:string;city:string}[];policy?:EstimatePolicy;dispatch?:{handoverRadiusMeters:number;allowGpsHandover:boolean};capacity?:{arrangedBulk?:boolean;maxOrders:number;mealCapacity:number;activeOrders:number;activeMeals:number};route?:{id:string;kind:string}[] };
const nextAction: Record<string, { status: string; label: string }> = {
  ACCEPTED: { status: "GOING_TO_PICKUP", label: "Head to pickup" },
  GOING_TO_PICKUP: { status: "PICKED_UP", label: "Confirm pickup" },
  PICKED_UP: { status: "OUT_FOR_DELIVERY", label: "Start delivery" },
  OUT_FOR_DELIVERY: { status: "DELIVERED", label: "Confirm delivered" },
};

export function DeliveryWorkspace() {
  const greet=useOrderGreeting();
  const {language}=useUiLanguage();
  const copy=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
  const time=(date:string)=>new Date(date).toLocaleString(language==="or"?"or-IN":language==="hi"?"hi-IN":"en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})+" IST";
  const [jobs, setJobs] = useState<Jobs>({ available: [], assigned: [], upcoming:[] });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState("");
  const [watchingId, setWatchingId] = useState("");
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
  const mealCapacity=jobs.capacity?.mealCapacity??6;
  const [cash,setCash]=useState<Record<string,number>>({});
  const [handoverCodes,setHandoverCodes]=useState<Record<string,string>>({});
  const [areaMessage,setAreaMessage]=useState("");const [areaBusy,setAreaBusy]=useState(false);
  const modal=useRef<HTMLDialogElement|null>(null);const seen=useRef(new Set<string>());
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
  }, []);

  useEffect(() => {
    const firstLoad = window.setTimeout(() => { void refresh(); }, 0);
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 8000);
    const refreshVisible = () => { if (!document.hidden) {seen.current.clear();void refresh();} };
    document.addEventListener("visibilitychange", refreshVisible);
    return () => {
      window.clearTimeout(firstLoad);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshVisible);
      if (watchId.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
    };
  }, [refresh]);

  useEffect(()=>{const dialog=modal.current;if(offer&&!dialog?.open)dialog?.showModal();if(!offer&&dialog?.open)dialog.close();},[offer]);
  useEffect(()=>{
    const openOffer=(event:Event)=>{const id=(event as CustomEvent<string>).detail;const job=[...jobs.available,...jobs.upcoming,...jobs.assigned.filter(item=>item.deliveryStatus==="ASSIGNED")].find(item=>item.orderId===id);if(job){setOfferError("");setOffer(job);}else setMessage("The delivery changed. Refresh your offers.");};
    window.addEventListener("paustik-open-delivery-offer",openOffer);return()=>window.removeEventListener("paustik-open-delivery-offer",openOffer);
  },[jobs]);
  useEffect(()=>{
    const reveal=(id:string|null)=>{
      if(!id)return;
      const job=[...jobs.assigned,...(jobs.planned??[])].find(item=>item.deliveryId===id);
      const card=job?document.getElementById("job-"+job.deliveryId):null;
      if(card){card.tabIndex=-1;card.scrollIntoView({behavior:"smooth",block:"center"});card.focus({preventScroll:true});}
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
      const r=await fetch("/api/delivery/availability",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(online?{isAvailable:true,useSavedPin:true,radiusKm:jobs.area?.radiusKm||25,mealCapacity,consent:true}:{isAvailable:false})});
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
    if(next.status==="DELIVERED" && job.cashPaise && cash[job.deliveryId]!==job.cashPaise){
      setMessage(copy("Confirm Cash received first.","पहले नकद मिलने की पुष्टि करें।","ପ୍ରଥମେ ନଗଦ ମିଳିଥିବା ନିଶ୍ଚିତ କରନ୍ତୁ।"));return;
    }
    setBusyId(job.deliveryId);
    setMessage("");
    try {
      const response = await fetch("/api/delivery/jobs/" + job.deliveryId, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: next.status, method,...(next.status==="DELIVERED"&&job.cashPaise?{cashPaise:cash[job.deliveryId]}:{}), ...(method === "OTP" ? { otp: handoverCodes[job.deliveryId] || "" } : {}) }),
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
    setWatchingId("");
  }, []);

  const startLocation = useCallback((job: DeliveryJob) => {
    if (!navigator.geolocation) {
      setGpsState("This device cannot provide GPS location.");
      return;
    }
    stopLocalWatch();
    lastSentAt.current = 0;
    setGpsState("Waiting for a precise GPS fix…");
    setWatchingId(job.deliveryId);
    watchId.current = navigator.geolocation.watchPosition(async (position) => {
      if (Date.now() - lastSentAt.current < 8000) return;
      lastSentAt.current = Date.now();
      try {
        const responses = await Promise.all(assignedJobs.current.filter(current => current.deliveryId === job.deliveryId || current.isSharingLocation).map(async current => {
        const response = await fetch("/api/delivery/jobs/" + current.deliveryId + "/location", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ latitude: position.coords.latitude, longitude: position.coords.longitude, accuracyMeters: position.coords.accuracy, sharingConsent: true }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "GPS update was not accepted.");
        return data; }));
        if(!responses.length)return;
        setGpsState("Location sharing is on · updated " + new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }));
      } catch (error) {
        setGpsState(error instanceof Error ? error.message : "GPS update was not accepted.");
      }
    }, (error) => {
      setGpsState(error.code === error.PERMISSION_DENIED ? "Location permission was declined. Enable it in browser settings to use delivery geofencing." : "Could not read GPS. Move outdoors and try again.");
      stopLocalWatch();
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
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

  if (loading) return <div className="dashboard-banner"><UiText text="Loading delivery board…"/></div>;
  return <div className="delivery-workspace">{message && <p className="workspace-message" role="status"><UiText text={message}/></p>}
    <section className="courier-status-bar"><div><span className="courier-online-dot" data-online={jobs.area?.online?"true":"false"}/><strong><UiText text={areaBusy?"Updating…":jobs.area?.online?"Online for nearby offers":"Offline for new offers"}/></strong><small>{jobs.area?.pin?<>{jobs.area.city} · {jobs.area.radiusKm} <UiText text="km radius."/></>:copy("Save a pickup area in Settings.","सेटिंग्स में पिकअप क्षेत्र सहेजें।","ସେଟିଂସ୍‌ରେ ପିକ୍‌ଅପ୍ ଅଞ୍ଚଳ ସେଭ୍ କରନ୍ତୁ।")}</small></div><div className="courier-status-actions">{jobs.area?.online?<button type="button" className="button button-small" disabled={areaBusy} onClick={()=>void availability(false)}><UiText text="Go offline"/></button>:jobs.area?.pin?<button type="button" className="button button-small" disabled={areaBusy} onClick={()=>void availability(true)}>{copy("Go online","ऑनलाइन जाएँ","ଅନ୍‌ଲାଇନ୍ ହୁଅନ୍ତୁ")}</button>:null}<Link href="/account/settings#delivery-preferences"><UiText text="Settings"/> →</Link></div>{areaMessage&&<p role="status"><UiText text={areaMessage}/></p>}</section>
    <DeliveryChimeControl chime={chime}/>
    <OrderStrip rows={[...jobs.assigned,...(jobs.planned??[]),...jobs.available,...jobs.upcoming].filter((job,i,list)=>list.findIndex(j=>j.orderId===job.orderId)===i).map(job=>({
      id:job.orderId,time:job.scheduledFor,title:job.pickup+" → "+job.dropoff,
      status:job.deliveryStatus==="PLANNED"?copy("Planned delivery","तय डिलीवरी","ଯୋଜିତ ଡେଲିଭରି"):job.deliveryStatus.toLowerCase().replaceAll("_"," "),
      detail:incomeMoney(job.estimatedPay),
      action:jobs.assigned.includes(job)&&job.deliveryStatus!=="ASSIGNED"||job.deliveryStatus==="PLANNED"
        ?<a href={"#job-"+job.deliveryId}><UiText text="View details"/> →</a>
        :<button type="button" className="strip-link" onClick={()=>{setOfferError("");setOffer(job)}}><UiText text="View details"/> →</button>
    }))}/>
    {!!jobs.planned?.length&&<section className="dashboard-card">
      <h2>{copy("My planned deliveries","मेरी तय डिलीवरी","ମୋ ଯୋଜିତ ଡେଲିଭରି")} · {jobs.planned.length}</h2>
      <div className="workspace-record-list">{jobs.planned.map(job=><article id={"job-"+job.deliveryId} key={job.deliveryId}>
       <strong>{job.pickup} → {job.dropoff}</strong>
       <p>{copy("Deliver by","डिलीवरी समय","ଡେଲିଭରି ସମୟ")} · {time(job.scheduledFor)}</p>
       <small>🔔 {time(new Date(Date.parse(job.scheduledFor)-1800000).toISOString())} · {incomeMoney(job.estimatedPay)}</small>
       {job.orderStatus==="READY_FOR_PICKUP"?<button className="button" disabled={!!busyId||!jobs.area?.online} onClick={()=>void claim(job)}>{copy("Start pickup","पिकअप शुरू करें","ପିକଅପ୍ ଆରମ୍ଭ କରନ୍ତୁ")}</button>:<p>{copy("Waiting for the kitchen to mark it ready","रसोई में तैयार होने की प्रतीक्षा है","ରୋଷେଇଘର ପ୍ରସ୍ତୁତ କରିବାକୁ ଅପେକ୍ଷା")}</p>}
       <DeliveryReleaseForm deliveryId={job.deliveryId} onComplete={async()=>{window.dispatchEvent(new Event("paustik-notifications-changed"));await refresh();}}/>
      </article>)}</div>
    </section>}
    {reminders.map(j=><p key={j.deliveryId} role="status" className="workspace-message">🔔 {copy("Delivery reminder","डिलीवरी अनुस्मारक","ଡେଲିଭରି ସ୍ମାରକ")} · {j.dropoff} · {time(j.scheduledFor)}</p>)}
    <label className="delivery-gps-preference"><input type="checkbox" checked={autoResume} onChange={event => toggleAutoResume(event.target.checked)}/><UiText text="Resume previously allowed GPS sharing for active deliveries"/></label>
    <PartnerIncomePanel role="DELIVERY_AGENT" compact/><section className="delivery-jobs-grid" id="delivery-jobs">
      <article className="dashboard-card">
        <div className="workspace-section-heading"><div><span className="eyebrow"><UiText text="Your route"/></span><h2 id="delivery-route"><UiText text="Assigned deliveries"/></h2></div><span className="customer-count">{jobs.assigned.length}</span></div>
        {jobs.assigned.length ? <div className="workspace-record-list">{jobs.assigned.map((job) => {
          const next = nextAction[job.deliveryStatus];
          return <article id={"job-"+job.deliveryId} key={job.deliveryId}>
            <strong>{copy("Agreed delivery time","तय डिलीवरी समय","ସହମତ ଡେଲିଭରି ସମୟ")} · {time(job.scheduledFor)}</strong>
            {!!job.cashPaise && <div className="profit-report"><strong><UiText text="Cash on delivery"/> · {incomeMoney(job.cashPaise/100)}</strong>
            {job.deliveryStatus==="OUT_FOR_DELIVERY" && <label style={{display:"flex",gap:10,alignItems:"center",minHeight:44}}>
              <input type="checkbox" style={{width:20,height:20}} checked={cash[job.deliveryId]===job.cashPaise}
              onChange={e=>setCash({...cash,[job.deliveryId]:e.currentTarget.checked?job.cashPaise!:0})}/>
              <UiText text="Cash received"/> · {incomeMoney(job.cashPaise/100)}</label>}</div>}
            <div className="workspace-record-head"><strong>{job.orderNumber}</strong><span className="customer-status customer-status-active"><UiText text={job.deliveryStatus.toLowerCase().replaceAll("_", " ")}/></span></div>
            {job.deliveryStatus !== "ASSIGNED" && <OrderCalls key={"calls-"+job.orderId+job.deliveryStatus} orderId={job.orderId} status={job.orderStatus}/>} <p>{job.items.join(", ")}</p><strong className="courier-job-pay">{incomeMoney(job.estimatedPay)} <UiText text="accepted estimate"/></strong>{job.extraLimit!==undefined&&<ExtraPay id={job.deliveryId} max={job.extraLimit} state={job.extraState} refresh={async()=>{await refresh()}}/>}<small><UiText text="Pickup:"/>{job.pickup} <UiText text="· Drop-off:"/>{job.dropoff}</small>
            <div className="delivery-pin-status"><span><UiText text={job.pickupPinned ? "Pickup geofence ready" : "Pickup pin missing"}/></span><span><UiText text={job.dropoffPinned ? "Drop-off geofence ready" : "Drop-off pin missing"}/></span></div>
            <div className="delivery-location-actions">
              {job.deliveryStatus==="ASSIGNED"&&(job.orderStatus==="READY_FOR_PICKUP"?<button type="button" className="button" disabled={Boolean(busyId)||jobs.area?.pickupsOpen===false||!jobs.area?.online} onClick={()=>void claim(job)}><UiText text="Accept delivery"/></button>:<p>{copy("Accept now and collect when the kitchen is ready.","अभी स्वीकार करें और तैयार होने पर लें।","ଏବେ ଗ୍ରହଣ କରନ୍ତୁ ଓ ପ୍ରସ୍ତୁତ ହେଲେ ନିଅନ୍ତୁ।")}</p>)}{job.deliveryStatus==="ASSIGNED"&&<button type="button" className="button button-quiet offer-decline" disabled={Boolean(busyId)} onClick={()=>void decline(job)}><UiText text="Decline"/></button>}{job.deliveryStatus === "ACCEPTED" && <button type="button" className="button button-quiet" onClick={() => advance(job)} disabled={busyId === job.deliveryId}><UiText text={busyId === job.deliveryId ? "Saving…" : "Head to pickup"}/></button>}
            {next && ["GOING_TO_PICKUP","OUT_FOR_DELIVERY"].includes(job.deliveryStatus) ? <div className="courier-handover"><label><UiText text={job.deliveryStatus==="GOING_TO_PICKUP"?"Kitchen pickup code":"Customer delivery code"}/><input aria-label={job.orderNumber+" handover code"} inputMode="numeric" maxLength={6} value={handoverCodes[job.deliveryId]||""} onChange={e=>setHandoverCodes(current=>({...current,[job.deliveryId]:e.target.value.replace(/\D/g,"")}))}/></label><button type="button" className="button" disabled={busyId===job.deliveryId||!/^\d{6}$/.test(handoverCodes[job.deliveryId]||"")} onClick={()=>void advance(job,"OTP")}><UiText text="Verify code &"/> <UiText text={job.deliveryStatus==="GOING_TO_PICKUP"?"collect":"complete"}/></button>{(job.deliveryStatus==="GOING_TO_PICKUP"||jobs.dispatch?.allowGpsHandover)&&<button type="button" className="button button-quiet" disabled={busyId===job.deliveryId} onClick={()=>void advance(job,"GPS")}><UiText text="Confirm using nearby GPS"/></button>}</div> : next && job.deliveryStatus !== "ACCEPTED" && <button type="button" className="button button-small" onClick={() => advance(job)} disabled={busyId === job.deliveryId}><UiText text={busyId === job.deliveryId ? "Saving…" : next.label}/></button>}
            {job.pickupNavigation && <a className="button button-quiet" href={`https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination: job.pickupNavigation, dir_action: "navigate" })}`} target="_blank" rel="noopener noreferrer"><UiText text="Google Maps · Kitchen ↗"/></a>}
              {job.dropoffNavigation && <a className="button button-quiet" href={`https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination: job.dropoffNavigation, dir_action: "navigate" })}`} target="_blank" rel="noopener noreferrer"><UiText text="Google Maps · Customer ↗"/></a>}
            </div>
            <small><UiText text="Opening a route shares its destination with Google Maps. Confirm the address before travelling. Navigation does not mark pickup or delivery complete. Keep Paustik open for location updates; background tracking may pause."/></small>
            {job.deliveryStatus !== "DELIVERED" && <div className="delivery-location-actions">
              {watchingId === job.deliveryId ? <button type="button" className="button button-quiet" onClick={() => stopLocation(job)}><UiText text="Stop sharing"/></button> : <button type="button" className="button button-quiet" onClick={() => startLocation(job)}><UiText text={job.isSharingLocation ? "Resume location sharing" : "Start location sharing"}/></button>}
              {job.isSharingLocation && watchingId !== job.deliveryId && <button type="button" className="delivery-revoke-button" onClick={() => stopLocation(job)}><UiText text="Revoke location sharing"/></button>}
              {watchingId === job.deliveryId && <small>{gpsState || "Waiting for GPS…"}</small>}
            </div>}

            {job.deliveryStatus!=="ASSIGNED"&&<DeliveryReleaseForm deliveryId={job.deliveryId} collected={["PICKED_UP","OUT_FOR_DELIVERY"].includes(job.deliveryStatus)} arranged={jobs.capacity?.arrangedBulk} onComplete={async released=>{if(released&&watchingId===job.deliveryId)stopLocalWatch();setSelectedJobs(current=>current.filter(id=>id!==job.deliveryId));window.dispatchEvent(new Event("paustik-notifications-changed"));await refresh();}}/>}
          </article>;
        })}</div> : <div className="customer-empty-state"><strong><UiText text="No delivery assigned"/></strong><span><UiText text="Accept a job when you are ready to take it."/></span></div>}
      </article>
      <article className="dashboard-card">
        <div className="workspace-section-heading"><div><span className="eyebrow"><UiText text="Ready nearby"/></span><h2 id="available-jobs"><UiText text="Available deliveries"/></h2></div><span className="customer-count">{jobs.available.length}</span></div>
        <p><small>{copy("First drop ₹19 minimum · Each extra drop on the same route ₹10","पहली डिलीवरी कम से कम ₹19 · उसी रूट पर हर अतिरिक्त डिलीवरी ₹10","ପ୍ରଥମ ଡେଲିଭରି ଅତି କମରେ ₹19 · ସେହି ରୁଟରେ ପ୍ରତି ଅତିରିକ୍ତ ଡେଲିଭରି ₹10")}</small></p>{selectedJobs.length>0&&<button className="button" type="button" disabled={Boolean(busyId)} onClick={()=>void reviewBatch()}><UiText text="Review collection batch ·"/>{selectedJobs.length} <UiText text="orders"/></button>}{batchPreview&&JSON.stringify(batchPreview.deliveryIds)===JSON.stringify(selectedJobs)&&<div className="courier-batch-summary"><h3><UiText text="Review your route before accepting"/></h3><p>{batchPreview.meals} <UiText text="meal units · Additional estimated earnings"/>{incomeMoney(batchPreview.estimate)}</p><ol>{batchPreview.route.map((stop,index)=><li key={index}>{stop.kind} · {stop.orderNumber} · {stop.area}</li>)}</ol><button className="button" type="button" disabled={Boolean(busyId)} onClick={()=>{const job=jobs.available.find(j=>j.deliveryId===selectedJobs[0]);if(job)void claim(job,selectedJobs);}}><UiText text="Accept reviewed batch"/></button></div>}{jobs.available.length ? <div className="workspace-record-list">{jobs.available.map((job) => <article key={job.deliveryId}>
          <label className="batch-select"><input type="checkbox" checked={selectedJobs.includes(job.deliveryId)} disabled={Boolean(busyId)||(!selectedJobs.includes(job.deliveryId)&&selectedJobs.length>=3)} onChange={e=>setSelectedJobs(current=>e.target.checked?[...current,job.deliveryId]:current.filter(id=>id!==job.deliveryId))}/> <UiText text="Add to collection batch"/></label><div className="workspace-record-head"><strong>{job.orderNumber}</strong><span className="customer-status customer-status-active"><UiText text="Ready for pickup"/></span></div>
          <p>{job.items.join(", ")}</p>{!!job.cashPaise&&<p><UiText text="Cash on delivery"/> · {incomeMoney(job.cashPaise/100)}</p>}<strong className="courier-job-pay">{incomeMoney(job.estimatedPay)} <UiText text="estimated pay"/></strong><small><UiText text="Pickup:"/>{job.pickup} <UiText text="· Drop-off:"/>{job.dropoff}</small>
          <div className="delivery-job-actions">
            <button className="button button-quiet" type="button" onClick={()=>{setOfferError("");setOffer(job);}}><UiText text="View details"/></button>
            <button className="button button-small" type="button" onClick={() => claim(job)} disabled={busyId === job.deliveryId}><UiText text={busyId === job.deliveryId ? "Accepting…" : "Accept delivery"}/></button><button className="button button-quiet offer-decline" type="button" disabled={Boolean(busyId)} onClick={()=>void decline(job)}><UiText text="Decline"/></button>
          </div>
        </article>)}</div> : <div className="customer-empty-state"><strong><UiText text="No ready jobs nearby"/></strong><span><UiText text={!jobs.area?.online?"Go online with your location to receive offers.":"No unassigned orders are ready within your saved area."}/></span></div>}
      </article>
    </section>

    <section className="dashboard-card courier-scheduled-panel"><div className="workspace-section-heading"><h2><UiText text="Scheduled & preparing deliveries"/></h2><span className="customer-count">{jobs.upcoming.length}</span></div>{jobs.upcoming.length>0&&<p>{copy("Accept ahead of time. We’ll remind you 30 minutes before delivery.","पहले स्वीकार करें। डिलीवरी से 30 मिनट पहले याद दिलाएँगे।","ଆଗରୁ ଗ୍ରହଣ କରନ୍ତୁ। ଡେଲିଭରିର ୩୦ ମିନିଟ୍ ପୂର୍ବରୁ ମନେ ପକାଇବୁ।")}</p>}{!jobs.upcoming.length&&<p className="courier-scheduled-empty"><UiText text="No scheduled deliveries yet. Published menus become jobs only after a customer books."/></p>}<div className="workspace-record-list">{jobs.upcoming.map(job=><article key={job.orderId}><div className="workspace-record-head"><strong>{job.pickup}</strong><b className="courier-job-pay">{incomeMoney(job.estimatedPay)} <UiText text="estimate"/></b></div><small>{new Date(job.scheduledFor).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} <UiText text="IST ·"/>{job.orderStatus.toLowerCase().replaceAll("_"," ")}</small><button className="plain-button" onClick={()=>{setOfferError("");setOffer(job);}}><UiText text="View upcoming offer"/></button></article>)}</div></section>
    <section className="courier-school-card"><span className="courier-school-icon" aria-hidden="true"><AppIcon name="school"/></span><div><strong>ASAP Delivery · ScooFoo</strong><p>{copy("Dedicated home-to-school tiffin pickups.","घर से स्कूल टिफिन के लिए अलग पिकअप।","ଘରୁ ସ୍କୁଲ୍ ଟିଫିନ୍ ପାଇଁ ଅଲଗା ପିକ୍‌ଅପ୍।")}</p></div><Link className="button button-quiet" href="#school-deliveries">{copy("School pickups →","स्कूल पिकअप →","ସ୍କୁଲ୍ ପିକ୍‌ଅପ୍ →")}</Link></section>
    {Boolean(jobs.capacity?.activeOrders)&&<section className="courier-batch-summary"><h2><UiText text="Your collection batch"/></h2>{jobs.capacity?.arrangedBulk ? <p><UiText text="Arranged bulk delivery ·"/>{jobs.capacity.activeMeals} <UiText text="meal units · use the vehicle agreed with operations."/></p> : <><p>{jobs.capacity?.activeOrders??0} <UiText text="/ 3 orders ·"/>{jobs.capacity?.activeMeals??0} / {jobs.capacity?.mealCapacity??mealCapacity} <UiText text="meal units"/></p><p><UiText text="Collect all orders first. Nearby pickups and drop-offs must fit a 2 km cluster and a 30-minute delivery window."/></p></>}<ol>{jobs.route?.map((stop,index)=><li key={stop.kind+stop.id}>{index+1}. <UiText text={stop.kind==="PICKUP"?"Collect":"Deliver"}/> · {jobs.assigned.find(job=>job.deliveryId===stop.id)?.orderNumber}</li>)}</ol></section>}
    <dialog ref={modal} className="delivery-offer-dialog" onCancel={e=>{if(busyId || (offer && !offer.isUpcoming && jobs.area?.pickupsOpen!==false))e.preventDefault();else {if(offer)seen.current.add(offer.orderId);setOffer(null);}}} aria-labelledby="delivery-offer-title">{offer&&<>
      {(offer.isUpcoming||jobs.area?.pickupsOpen===false)&&<button className="offer-close" type="button" aria-label="Close delivery offer" disabled={Boolean(busyId)} onClick={()=>{seen.current.add(offer.orderId);setOffer(null)}}>×</button>}
      <span className="eyebrow"><UiText text={offer.isUpcoming?"New nearby order":"Ready for pickup"}/></span>
      <h2 id="delivery-offer-title"><UiText text={offer.isUpcoming?"An upcoming delivery nearby":"New delivery request"}/></h2>
      <strong className="offer-pay">{incomeMoney(offer.estimatedPay)}<small><UiText text="estimated courier pay"/></small></strong>
      {offer.service&&<p>{offer.service}</p>}<p>{offer.pickup}</p><small><UiText text="Drop-off area:"/>{offer.dropoff}</small>
      <p>{new Date(offer.scheduledFor).toLocaleString(language==="or"?"or-IN":language==="hi"?"hi-IN":"en-IN",{timeZone:"Asia/Kolkata"})} <UiText text="IST"/></p>
      <small>{offer.routeDistanceKm===null?copy("Distance not available","दूरी उपलब्ध नहीं","ଦୂରତା ଉପଲବ୍ଧ ନାହିଁ"):offer.routeDistanceKm.toFixed(1)+copy(" km straight-line estimate"," किमी सीधी दूरी का अनुमान"," କିମି ସିଧା ଦୂରତା ଆକଳନ")}<UiText text=". Final route and settlement can differ."/></small>
      {offer.isUpcoming&&<p>{copy("Accept now and collect when the kitchen is ready.","अभी स्वीकार करें और तैयार होने पर लें।","ଏବେ ଗ୍ରହଣ କରନ୍ତୁ ଓ ପ୍ରସ୍ତୁତ ହେଲେ ନିଅନ୍ତୁ।")}</p>}
      {offer.isUpcoming&&<p>🔔 {copy("Reminder","अनुस्मारक","ସ୍ମାରକ")} · {time(new Date(Date.parse(offer.scheduledFor)-1800000).toISOString())}</p>}
      {!chime.ready && chime.enabled && <button type="button" className="button button-quiet" onClick={()=>void chime.preview(offer.service==="Homemade product"?"product":"meal")}><UiText text="Enable delivery sound"/></button>}
      {offerError&&<p role="alert" className="offer-response-error">{offerError}</p>}
      <div className="delivery-offer-actions"><button className="button" type="button" disabled={Boolean(busyId)||!jobs.area?.online} onClick={()=>void claim(offer)}><UiText text={busyId===offer.deliveryId?"Saving…":"Accept delivery"}/></button><button className="button button-quiet offer-decline" type="button" disabled={Boolean(busyId)} onClick={()=>void decline(offer)}><UiText text="Decline"/></button></div>
      <small>{copy("Decline skips this order for you. It does not cancel the customer's order.","अस्वीकार करने पर यह ऑर्डर आपको नहीं दिखेगा। ग्राहक का ऑर्डर रद्द नहीं होगा।","ଅସ୍ୱୀକାର କଲେ ଏହି ଅର୍ଡର ଆପଣଙ୍କୁ ଆଉ ଦେଖାଯିବ ନାହିଁ। ଗ୍ରାହକଙ୍କ ଅର୍ଡର ବାତିଲ ହେବ ନାହିଁ।")}</small>
    </>}</dialog>
    <section className="delivery-privacy-note"><strong><UiText text="GPS is opt-in."/></strong> <UiText text="Your location is shared with the customer only while the order is picked up or out for delivery. Paustik stores one latest point and clears it at handover or when you stop sharing."/></section>
    


    <p className="dashboard-banner"><UiText text="Pickup GPS uses 150 m. Delivery GPS uses the operations setting, normally 100 m. Handover codes work when GPS is unavailable. Contact operations for a recorded exception."/></p>
  </div>;
}
