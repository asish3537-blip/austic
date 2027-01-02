
"use client";
import { ManualRefreshButton } from "@/components/manual-refresh-button";
import {SlideAction} from "./slide-action";
import {routeCash} from "@/lib/asap-coupon";
import {ASAP_INTERNAL_FEE_PAISE,ASAP_MIN_CONTRIBUTION_PAISE} from "@/lib/asap-pricing";
import {AsapServicePayment} from "./asap-service-payment";
import {businessFee} from "@/lib/asap-business";

import {useDeliveryChime,useOfferRing,useIncomingRefresh} from "@/components/delivery-chime";

import {PhotoDisclosure,SharePhotos} from "@/components/asap-photos";
import {ActionRequestQueue} from "./action-request-queue";
import {resizePhoto} from "@/components/order-photos";
import {UiText,useUiLanguage} from "@/components/ui-language";

import Link from "next/link";
import {useCallback, useEffect, useId, useRef, useState, type FormEvent} from "react";
import {googleAddressUrl, googleMapUrl, type MapPoint} from "@/lib/google-maps";
import {incomeMoney} from "@/lib/earnings-estimates";
import {ASAP_INITIAL_RUPEES, ASAP_MAX_RUPEES, validTiffinWeight} from "@/lib/asap-rules";

type Shipment = {
  photoKey?:string|null; id: string; version: number; status: string; offerEndsAt: string; category: string;
  pickup: string; dropoff: string; distanceMeters: number; payoutRupees: number; discountPaise:number; businessFeePaise:number; serviceFeePaise:number;serviceFeePaid:boolean;serviceFeeCheckoutStarted:boolean;serviceFeeRefunded:boolean;serviceFeeProcessorPaise?:number|null; businessAccount?:string; grams: number; sizeCm: number[];
  cashAtDropoff?: boolean; cashReceivedAt?: string | null;
  description?: string; pickupCode?: string; deliveryCode?: string; pickupNavigation?: string|null; dropoffNavigation?: string|null;
};
type Address = {id: string; label: string; locality: string; city: string};
type Dispatch = {externalProviders?:readonly {id:string;name:string;enabled:boolean}[];offers?:{code:string;discountPaise:number}[];businessAfternoon?:boolean;businessEvening?:boolean;shipments?: Shipment[]; available?: Shipment[]; assigned?: Shipment[]; addresses?: Address[]};
const statusLabel: Record<string,string> = {
  FEE_PENDING:"Service fee pending",
  OFFERED:"Waiting for a rider", UNCLAIMED:"No rider accepted", ACCEPTED:"Rider accepted",
  PICKED_UP:"Picked up", DELIVERED:"Delivered", CANCELLED:"Cancelled"
};

function ParcelCashStatus({ parcel }: { parcel: Shipment }) {
  if(parcel.discountPaise===parcel.payoutRupees*100)return <UiText text="No cash due"/>;
  if (!parcel.cashAtDropoff) return <UiText text="Cash at pickup"/>;
  return <><UiText text="Pay on delivery"/> · <UiText text={parcel.cashReceivedAt ? "Cash received" : "Cash due at drop-off"}/></>;
}

function ParcelJobDetails({ parcel }: { parcel: Shipment }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  return <div className="sf-actions">
    <button type="button" className="button button-quiet" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
      <UiText text="View details"/>
    </button>
    <dialog ref={dialog} className="delivery-offer-dialog" aria-labelledby={titleId}>
      <button type="button" className="offer-close" aria-label="Close delivery details" onClick={() => dialog.current?.close()}>×</button>
      <h2 id={titleId}><UiText text="ASAP delivery details"/></h2>
      <p><UiText text={parcel.category === "FOOD" ? "Tiffin" : "Small product"}/> · <UiText text={statusLabel[parcel.status] ?? parcel.status}/></p>
      {parcel.description && <p>{parcel.description}</p>}
      <dl>
        <dt><UiText text="Pickup"/></dt><dd>{parcel.pickup}</dd>
        <dt><UiText text="Drop-off"/></dt><dd>{parcel.dropoff}</dd>
        <dt><UiText text="Straight-line distance"/></dt><dd>{(parcel.distanceMeters / 1000).toFixed(1)} km</dd>
        <dt><UiText text={parcel.sizeCm.length?"Size and weight":"Weight (kg)"}/></dt><dd>{parcel.sizeCm.length?parcel.sizeCm.join(" × ")+" cm · ":""}{parcel.grams / 1000} kg</dd>
        <dt><UiText text="Rider pay"/></dt><dd>{incomeMoney(parcel.payoutRupees)} · <ParcelCashStatus parcel={parcel}/></dd>
      </dl>
    </dialog>
  </div>;
}

export function AsapWorkspace({mode}:{mode:"sender"|"courier"|"admin"}) {
  const {t,language}=useUiLanguage();
  const [checkout,review]=useState(false);
  const [coupon,choose]=useState("");
  const [business,setBusiness]=useState(false);
  const [small,setSmall]=useState(false);
  const words=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
  const feeLabel=(fare:number,fee:number,upfront=0)=>words("Business fee","व्यावसायिक शुल्क","ବ୍ୟବସାୟିକ ଶୁଳ୍କ")+" "+incomeMoney(fee/100)+" · "+words("Remaining business fee at delivery","डिलीवरी पर शेष व्यावसायिक शुल्क","ଡେଲିଭରିରେ ବାକି ବ୍ୟବସାୟିକ ଶୁଳ୍କ")+" "+incomeMoney(Math.max(0,fee-upfront)/100)+" · "+words("Total","कुल","ମୋଟ")+" "+incomeMoney(fare+fee/100);
  const slots="2–5 pm · 8:30–10 pm IST";
  const [data,setData] = useState<Dispatch>({});
  const [offerClock,setOfferClock]=useState(0);
  const creditName=(c:string)=>c==="PAUSTIK:COINS"?"Paustik Coins":c==="PAUSTIK:WALLET"?"Paustik Pay":c;
  const [fare,setFare]=useState<number>(ASAP_INITIAL_RUPEES);
  const discount=Math.min(fare*100,data.offers?.find(o=>o.code===coupon)?.discountPaise??0);
  const cash=routeCash(fare,discount);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const rider = mode === "courier";
  const sound = useDeliveryChime("asap", rider);
  const [dropoff,setDropoff] = useState("");
  const [cashTiming, setCashTiming] = useState<"pickup" | "dropoff">("pickup");
  const [area,setArea] = useState("");
  const [location,setLocation] = useState<MapPoint|null>(null);
  const [locationMessage,setLocationMessage] = useState("");
  const [locating,setLocating] = useState(false);
  const refreshing = useRef(false);
  const refresh = useCallback(async () => {
    if (refreshing.current) return;
    refreshing.current = true;
    try {
      const response = await fetch(checkout?"/api/asap?checkout=1":"/api/asap",{cache:"no-store"});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setOfferClock(Date.now());setData(result);
      if(mode==="courier")setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load ASAP deliveries.");
    } finally { refreshing.current = false; }
  }, [mode,checkout]);
  useEffect(() => {
    const first = setTimeout(() => void refresh(),0);
    return () => clearTimeout(first);
  }, [refresh]);
  useEffect(()=>{if(!rider)return;const timer=window.setInterval(()=>setOfferClock(Date.now()),1000);return()=>window.clearInterval(timer);},[rider]);
  useIncomingRefresh(refresh,rider);
  const [offerId, offerVersion, offerDeadline] = [data.available?.[0]?.id, data.available?.[0]?.version, data.available?.[0]?.offerEndsAt];
  useOfferRing(sound, rider && !busy && offerId ? offerId+":"+offerVersion : undefined, offerDeadline,"asap");

  async function save(body: Record<string,unknown>, image?:FormDataEntryValue|null) {
    setBusy(true);setError("");
    try {
      let photoWarning="";
      const handover=body.action==="pickup"||body.action==="deliver";
      if(image instanceof File&&image.size>0){
        try{body.photo=await resizePhoto(image);}catch(cause){
          if(!handover)throw cause;
          photoWarning="Optional photo could not be opened. Continuing with the handover code.";
        }
      }
      const response=await fetch("/api/asap",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const result=await response.json();
      if (!response.ok) throw new Error(result.error);
      if (mode==="sender") window.dispatchEvent(new Event("paustik-wallet-updated"));
      await refresh();
      if(result.photoWarning||photoWarning)setError(result.photoWarning||photoWarning);
      return true;
    } catch(cause) {
      setError(cause instanceof Error ? cause.message : "Could not update ASAP delivery.");
      return false;
    } finally {setBusy(false);}
  }

  function requestLocation() {
    if (!navigator.geolocation) {
      setLocationMessage("Location is unavailable here. Enter the address or use a Google Maps pin link.");
      return;
    }
    setLocating(true);
    setLocationMessage("Getting your location…");
    navigator.geolocation.getCurrentPosition(({coords}) => {
      setLocation({latitude:coords.latitude,longitude:coords.longitude});
      setLocationMessage("Location added. You can add an address or landmark for your rider.");
      setLocating(false);
    }, () => {
      setLocationMessage("Could not get your location. Enter the address or use a Google Maps pin link.");
      setLocating(false);
    }, {enableHighAccuracy:true,timeout:12000});
  }

  const mapAddress = [dropoff.trim(),area.trim()].filter(Boolean).join(", ");
  const mapPreview = location ? googleMapUrl(location) : mapAddress ? googleAddressUrl(mapAddress) : null;

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form=event.currentTarget;
    const f=new FormData(form);
    if(!checkout){
      if(busy)return;
      setBusy(true);setError("");
      try{
        const response=await fetch("/api/asap",{method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({action:"fare",pickupAddressId:f.get("pickup"),dropoff:f.get("dropoff"),
            dropoffArea:f.get("area"),mapLink:f.get("mapLink")??undefined,...location})});
        const result=await response.json();
        if(!response.ok||!Number.isSafeInteger(result.fare))throw Error(result.error||"Review delivery again.");
        setFare(result.fare);review(true);
      }catch(e){setError(e instanceof Error?e.message:"Review delivery again.");}
      finally{setBusy(false);}
      return;
    }
    const grams=Math.round(Number(f.get("kg"))*1000);
    if (!validTiffinWeight(grams)) {
      setError("Enter a weight from 0.001 to 5 kg.");
      return;
    }
    if (await save({action:"create",expectedFare:fare,coupon,discountPaise:discount,feePaise:business?businessFee(fare):0,serviceFeePaise:ASAP_INTERNAL_FEE_PAISE,pickupAddressId:f.get("pickup"),dropoff:f.get("dropoff"),dropoffArea:f.get("area"),
      ...location,mapLink:f.get("mapLink")??undefined,business,category:business&&small?"SMALL_ITEM":"FOOD",
      description:f.get("description"),grams,packed:f.get("packed")==="on",
      ...(cashTiming === "dropoff" ? {cashAtDropoff:f.get("cash")==="on"} : {cashAtPickup:f.get("cash")==="on"})},f.get("photo"))) {
      form.reset();review(false);choose("");setBusiness(false);setSmall(false);
      setDropoff("");
      setCashTiming("pickup");
      setArea("");
      setLocation(null);
      setLocationMessage("");
    }
  }

  const rows=rider ? [...(data.available??[]),...(data.assigned??[])] : data.shipments??[];
  const past=(row:Shipment)=>mode==="sender"&&["DELIVERED","CANCELLED"].includes(row.status);
  const previous=rows.filter(past);
  const shipmentCard=(row:Shipment)=><article className="sf-card" key={row.id}>
      <h3>{t(row.category==="FOOD"?"Tiffin":"Small product")} · {t(statusLabel[row.status]??row.status)}</h3>
      {row.description&&<p>{row.description}</p>}
      {mode!=="admin" && row.status!=="CANCELLED" && (!rider || row.status!=="OFFERED") &&
        <PhotoDisclosure key={"photos-"+row.status} id={row.id}/>}
      {row.photoKey&&<SharePhotos id={row.id} photoKey={row.photoKey}/>}
      <p><UiText text="Pickup"/> <strong>{row.pickup}</strong><br/><UiText text="Drop-off"/> <strong>{row.dropoff}</strong></p>
      <p>{(row.distanceMeters/1000).toFixed(1)} <UiText text="km straight line ·"/> {row.sizeCm.length?row.sizeCm.join(" × ")+" cm · ":""}{row.grams/1000} kg</p>
      {row.businessFeePaise>0&&<p><b>{words("Business delivery","व्यावसायिक डिलीवरी","ବ୍ୟବସାୟିକ ଡେଲିଭରି")}</b>
      {row.businessAccount&&<small style={{display:"block",overflowWrap:"anywhere"}}>{row.businessAccount} · {row.id}</small>}
      {!rider&&row.status!=="CANCELLED"&&<span style={{display:"block"}}>{feeLabel(routeCash(row.payoutRupees,row.discountPaise),row.businessFeePaise,row.serviceFeePaise)}</span>}</p>}
    {!rider&&row.serviceFeePaise>0&&<div className="sf-card"><strong>{words("Paustik platform fee","पौष्टिक सेवा शुल्क","ପୌଷ୍ଟିକ ସେବା ଶୁଳ୍କ")} · {incomeMoney(row.serviceFeePaise/100)}</strong><p>{row.serviceFeeRefunded?words("Refund credited to Paustik Pay","पौष्टिक पे में रिफंड","ପୌଷ୍ଟିକ ପେରେ ଫେରସ୍ତ"):row.serviceFeePaid?words("Payment verified","भुगतान सत्यापित","ଦେୟ ଯାଞ୍ଚ ହୋଇଛି"):words("Payment pending","भुगतान बाकी","ଦେୟ ବାକି")}</p>{mode==="admin"&&row.serviceFeePaid&&!row.serviceFeeRefunded&&row.serviceFeeProcessorPaise!=null&&<small>{words("Contribution after processing","प्रोसेसिंग के बाद योगदान","ପ୍ରକ୍ରିୟାକରଣ ପରେ ଆୟ")} · {incomeMoney((row.serviceFeePaise-row.serviceFeeProcessorPaise)/100)}</small>}{mode==="sender"&&(row.status==="FEE_PENDING"||row.status==="CANCELLED"&&!row.serviceFeePaid&&row.serviceFeeCheckoutStarted)&&<AsapServicePayment id={row.id} refresh={refresh} reconcileOnly={row.status==="CANCELLED"}/>}</div>}
    {row.discountPaise>0&&<p>{words("Credit or coupon","क्रेडिट या कूपन","କ୍ରେଡିଟ୍ କିମ୍ବା କୁପନ")} −{incomeMoney(row.discountPaise/100)} · {words("Cash","नकद","ନଗଦ")} {incomeMoney(routeCash(row.payoutRupees,row.discountPaise))}{mode!=="sender"&&<> · {words("Paustik share due to rider after delivery","डिलीवरी के बाद पौष्टिक का देय हिस्सा","ଡେଲିଭରି ପରେ ପୌଷ୍ଟିକର ଦେୟ")} {incomeMoney(row.discountPaise/100)}</>}</p>}
    <p><strong>{incomeMoney(mode==="sender"?routeCash(row.payoutRupees,row.discountPaise):row.payoutRupees)} </strong> · <ParcelCashStatus parcel={row}/></p>
      {row.pickupNavigation&&<p><a href={row.pickupNavigation}><UiText text="Directions to pickup"/></a> · {row.dropoffNavigation&&<a href={row.dropoffNavigation}><UiText text="Directions to drop-off"/></a>}</p>}
      {row.pickupCode&&<p>{t("Pickup code")} <strong>{row.pickupCode}</strong> · {t("Give this to the rider at handover.")}</p>}
      {row.deliveryCode&&<p>{t("Receiving code")} <strong>{row.deliveryCode}</strong> · {t("Share this privately with the recipient.")}</p>}
      {rider && <ParcelJobDetails parcel={row}/>}
      {rider&&row.status==="OFFERED"&&<div className="sf-actions">
        <SlideAction label="Accept delivery" disabled={busy} onConfirm={()=>void save({action:"accept",id:row.id,version:row.version})}/>
        <SlideAction label="Decline" reverse disabled={busy} onConfirm={()=>void save({action:"decline",id:row.id,version:row.version})}/>
      </div>}
      {rider&&["ACCEPTED","PICKED_UP"].includes(row.status)&&<form key={row.status} className="workspace-form" onSubmit={event=>{
        event.preventDefault();const form=new FormData(event.currentTarget);const otp=form.get("otp");
        void save({action:row.status==="ACCEPTED"?"pickup":"deliver",id:row.id,version:row.version,otp,
          ...(row.status === "PICKED_UP" && row.cashAtDropoff && form.get("cash-received") === "on" ? {cashReceived:true} : {})
        },(form.get("photo-camera") instanceof File && (form.get("photo-camera") as File).size>0)?form.get("photo-camera"):form.get("photo"));
      }}>
        {<label>{t(row.status==="ACCEPTED"?"Pickup photo (optional)":"Delivery photo (optional)")}<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"/><small>{t("Show only the sealed delivery. Avoid faces, addresses and personal labels. Food/tiffin photos are automatically checked by AI. You can continue without a photo.")}</small></label>}
        <label>{t("Or take a photo (optional)")}<input type="file" name="photo-camera" accept="image/jpeg,image/png,image/webp" capture="environment"/></label>
        <label>{t(row.status==="ACCEPTED"?"Pickup code":"Receiving code")}<input name="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={12} required/></label>
        {row.status === "PICKED_UP" && row.cashAtDropoff && row.discountPaise<row.payoutRupees*100 && <label>
          <input type="checkbox" name="cash-received" required/>
          <span>{t("Cash received at drop-off")}: {incomeMoney(routeCash(row.payoutRupees,row.discountPaise))}</span>
        </label>}
        <button className="button" disabled={busy}>{t(row.status==="ACCEPTED"?"Confirm pickup":"Confirm delivery")}</button></form>}
      {mode==="sender"&&row.status==="UNCLAIMED"&&<form className="workspace-form" onSubmit={event=>{
        event.preventDefault();const extra=Number(new FormData(event.currentTarget).get("extra"));
        if(window.confirm(`Offer ${incomeMoney(routeCash(row.payoutRupees+extra,row.discountPaise))} to rider, payable in cash at ${row.cashAtDropoff ? "drop-off" : "pickup"}?`+(row.businessFeePaise?" "+feeLabel(routeCash(row.payoutRupees+extra,row.discountPaise),businessFee(row.payoutRupees+extra),row.serviceFeePaise):"")))void save({action:"reoffer",feePaise:row.businessFeePaise?businessFee(row.payoutRupees+extra):0,id:row.id,version:row.version,extra});
      }}><label><UiText text="Extra rider pay (₹)"/><input name="extra" type="number" min={0} max={Math.max(0,ASAP_MAX_RUPEES-row.payoutRupees)} defaultValue={0} required/></label>
        <button className="button" disabled={busy}><UiText text="Review and send new offer"/></button></form>}
      {!rider&&["FEE_PENDING","OFFERED","UNCLAIMED","ACCEPTED"].includes(row.status)&&<button className="button button-quiet" disabled={busy}
        onClick={()=>{if(window.confirm(t("Cancel this request before pickup?")))void save({action:"cancel",id:row.id,version:row.version});}}><UiText text="Cancel request"/></button>}
    </article>;
  return <section id="asap-deliveries" className="sf-workspace">
    {rider&&<ActionRequestQueue popupOnly busy={busy} error={error} items={(data.available??[]).filter(row=>row.status==="OFFERED"&&Date.parse(row.offerEndsAt)>offerClock).map(row=>({
     id:"asap:"+row.id+":"+row.version,title:"ASAP delivery request",icon:"jobs",
     detail:t(row.category==="FOOD"?"Tiffin":"Small product")+" · "+(row.distanceMeters/1000).toFixed(1)+" km",
     meta:incomeMoney(row.payoutRupees)+" · "+new Date(row.offerEndsAt).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Kolkata"})+" IST",
     actions:[{label:"Accept delivery",primary:true,run:()=>void save({action:"accept",id:row.id,version:row.version})},
              {label:"Decline",run:()=>void save({action:"decline",id:row.id,version:row.version})}]
    }))}/>}
    <ManualRefreshButton label="Refresh tiffin requests" refresh={refresh}/>
    {mode==="admin"&&<section className="sf-card"><h2>{words("External delivery fallback","बाहरी डिलीवरी विकल्प","ବାହ୍ୟ ଡେଲିଭରି ବିକଳ୍ପ")}</h2><p>{words("Internal ASAP riders have priority. External booking requires verified coverage, rates and API access.","आंतरिक ASAP राइडर प्राथमिक हैं। बाहरी बुकिंग के लिए कवरेज, दर और API की पुष्टि चाहिए।","ଆଭ୍ୟନ୍ତରୀଣ ASAP ରାଇଡରଙ୍କୁ ପ୍ରାଥମିକତା। ବାହ୍ୟ ବୁକିଂ ପାଇଁ ଯାଞ୍ଚିତ କଭରେଜ୍, ଦର ଓ API ଦରକାର।")}</p>{data.externalProviders?.map(provider=><p key={provider.id}>{provider.name} · {words("Quotation pending","कोटेशन लंबित","କୋଟେସନ୍ ବକେୟା")}</p>)}<small>{words("Minimum delivery contribution","न्यूनतम डिलीवरी योगदान","ସର୍ବନିମ୍ନ ଡେଲିଭରି ଆୟ")} · {incomeMoney(ASAP_MIN_CONTRIBUTION_PAISE/100)}</small></section>}
    {rider&&<><h2><UiText text="Home-to-home tiffins"/></h2><button className="button button-quiet" type="button" aria-pressed={sound.enabled} onClick={()=>void sound.toggle()}><UiText text={sound.enabled?"Mute tiffin sound":"Enable tiffin sound"}/></button></>}
    {rider&&data.businessAfternoon!==undefined&&<details className="sf-card"><summary>{words("Extra business jobs","अतिरिक्त व्यावसायिक काम","ଅତିରିକ୍ତ ବ୍ୟବସାୟିକ କାମ")} · {Number(data.businessAfternoon)+Number(data.businessEvening)} / 2</summary>
      <p>{words("Choose daily shifts. Stay online for nearby offers. You keep the full fare.","रोज़ की पाली चुनें। काम के लिए ऑनलाइन रहें। पूरा किराया आपका है।","ଦୈନିକ ସମୟ ବାଛନ୍ତୁ। ଅନଲାଇନ୍ ରୁହନ୍ତୁ। ପୂରା ଭଡ଼ା ଆପଣ ପାଇବେ।")}</p>
      <div className="tiffin-consent">{(["businessAfternoon","businessEvening"] as const).map((slot,i)=><label key={slot}><input type="checkbox" disabled={busy} checked={!!data[slot]} onChange={e=>void save({action:"availability",slot,enabled:e.target.checked})}/>{i?"8:30–10 pm IST":"2–5 pm IST"}</label>)}</div>
    </details>}
    {rider&&sound.enabled&&<button type="button" className="asap-listen" onClick={()=>void sound.preview()}>{t("Test tiffin ringtone")}</button>}
    {error&&<p role="alert" className="sf-error">{t(error)}</p>}
    {mode==="sender"&&data.addresses&&(!data.addresses.length
      ? <p><Link href="/account/settings#delivery-address"><UiText text="Save a pickup address with a map pin"/></Link></p>
      : <details className="sf-card asap-request" open={!rows.some(row=>["OFFERED","UNCLAIMED","ACCEPTED","PICKED_UP"].includes(row.status))}>
        <summary>{words("Send a tiffin or book a business delivery","टिफिन भेजें या व्यावसायिक डिलीवरी बुक करें","ଟିଫିନ୍ ପଠାନ୍ତୁ କିମ୍ବା ବ୍ୟବସାୟିକ ଡେଲିଭରି ବୁକ୍ କରନ୍ତୁ")}</summary>
        <form className="tiffin-form" onSubmit={send} onChange={event=>{
          if(["pickup","dropoff","area","mapLink"].includes(event.target.getAttribute("name")??""))review(false);
        }}>
          <div className="tiffin-consent"><label><input type="checkbox" checked={business} onChange={e=>{setBusiness(e.target.checked);setSmall(false)}}/>{words("Business pickup","व्यावसायिक पिकअप","ବ୍ୟବସାୟିକ ପିକଅପ୍")} (₹5 + 10%) · {slots}</label>
          {business&&<label><input type="checkbox" checked={small} onChange={e=>setSmall(e.target.checked)}/>{t("Small product")} · 30 × 25 × 20 cm max</label>}</div>
          <section className="tiffin-step">
          <h3><span>1</span>{t("Pickup and drop-off")}</h3>
          <label>{t("Pickup address")}<select name="pickup" required>{data.addresses.map(a=><option key={a.id} value={a.id}>{a.label} · {a.locality}, {a.city}</option>)}</select></label>

          <label>{t("Drop-off address or landmark")}<input name="dropoff" maxLength={240} value={dropoff} onChange={event=>setDropoff(event.target.value)} placeholder="House number, street and PIN code"/></label>
          <label>{t("Drop-off locality and city")}<input name="area" maxLength={100} minLength={3} required placeholder="Locality, city" value={area} onChange={event=>setArea(event.target.value)}/></label>
          <div className="tiffin-location">
            <button type="button" disabled={locating||busy} onClick={()=>{review(false);requestLocation();}}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 0v4m0 16v4M0 12h4m16 0h4"/></svg>{t("Use current location")}</button>

            {mapPreview&&<a href={mapPreview} target="_blank" rel="noopener noreferrer"><UiText text="Check in Google Maps"/></a>}
            {location&&<button className="button button-quiet" type="button" disabled={locating||busy} onClick={()=>{review(false);setLocation(null);setLocationMessage("");}}><UiText text="Remove location"/></button>}
          </div>
          {locationMessage&&<p role="status">{locationMessage}</p>}
          <small><UiText text="Use GPS only if you’re at the drop-off."/></small>
          {!location&&<details className="tiffin-pin"><summary>{t("Google Maps pin link (optional)")}</summary><input aria-label={t("Google Maps pin link (optional)")} name="mapLink" type="url" maxLength={2048} placeholder="Paste a Maps link"/></details>}
          </section>
          <section className="tiffin-step">
          <h3><span>2</span>{small?t("Small product"):t("Your sealed tiffin")}</h3>
          <label>{small?words("Contents","सामग्री","ସାମଗ୍ରୀ"):t("Tiffin contents")}<input name="description" placeholder={small?"":"Rice, dal and vegetables"} maxLength={140} minLength={3} required/></label>
          <label>{small?words("Package photo","पैकेट का फोटो","ପ୍ୟାକେଟ୍ ଫଟୋ"):t("Tiffin photo")}<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required/><small>{t("Show only the package, without faces, addresses or personal labels. Food/tiffin photos may be checked by AI against the handover photos.")}</small></label>
          {!small&&<small>{t("Photograph just the sealed tiffin. Leave out faces and address labels.")}</small>}
          <label style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,flexWrap:"wrap"}}>
            <span>{t("Weight (kg)")} · {t("Up to 5 kg")}</span>
            <input name="kg" style={{width:"7rem",maxWidth:"100%"}} type="number" inputMode="decimal" placeholder="0.5" min={.001} max={5} step=".001" required/>
          </label>
          </section>{!checkout?<button className="button" disabled={busy||locating}>{words("Review delivery","डिलीवरी देखें","ଡେଲିଭରି ଦେଖନ୍ତୁ")} →</button>:<><section className="tiffin-step"><h3><span>3</span>{t("Rider pay")} <b>{incomeMoney(fare)}</b></h3>
          <label>{words("Paustik Pay credit","पौष्टिक पे क्रेडिट","ପୌଷ୍ଟିକ ପେ କ୍ରେଡିଟ୍")}<select value={coupon} onChange={e=>choose(e.target.value)}>
            <option value="">{words("Pay rider fare directly","राइडर किराया सीधे दें","ରାଇଡର ଭଡ଼ା ସିଧା ଦିଅନ୍ତୁ")}</option>
            {data.offers?.filter(o=>o.code==="PAUSTIK:WALLET").map(o=><option disabled={!o.discountPaise} value={o.code} key={o.code}>{creditName(o.code)} · {incomeMoney(Math.min(fare,o.discountPaise/100))}</option>)}
          </select></label>
          {coupon&&<small>{words("Funded wallet credit is reserved until delivery or cancellation.","वॉलेट क्रेडिट डिलीवरी या रद्द होने तक आरक्षित है।","ୱାଲେଟ୍ କ୍ରେଡିଟ୍ ଡେଲିଭରି ବା ବାତିଲ୍ ପର୍ଯ୍ୟନ୍ତ ସଂରକ୍ଷିତ।")}</small>}
          <small>{words("₹29 maximum base rider fare within the eligible delivery radius.","योग्य डिलीवरी क्षेत्र में राइडर का अधिकतम मूल किराया ₹29।","ଯୋଗ୍ୟ ଡେଲିଭରି ଅଞ୍ଚଳରେ ରାଇଡରଙ୍କ ମୂଳ ଭଡ଼ା ସର୍ବାଧିକ ₹୨୯।")}</small>
          <strong>{words("Cash due","देय नकद","ଦେୟ ନଗଦ")} {incomeMoney(cash)}</strong>
          <p>{words("Paustik platform fee before dispatch","डिस्पैच से पहले पौष्टिक सेवा शुल्क दें","ଡିସ୍ପାଚ୍ ପୂର୍ବରୁ ପୌଷ୍ଟିକ ସେବା ଶୁଳ୍କ ଦିଅନ୍ତୁ")} · <strong>{incomeMoney(ASAP_INTERNAL_FEE_PAISE/100)}</strong></p>
          <p>{words("Total due after wallet credit","वॉलेट क्रेडिट के बाद कुल देय","ୱାଲେଟ୍ କ୍ରେଡିଟ୍ ପରେ ମୋଟ ଦେୟ")} · <strong>{incomeMoney(cash+(business?businessFee(fare):ASAP_INTERNAL_FEE_PAISE)/100)}</strong></p>
          {business&&<p>{feeLabel(cash,businessFee(fare),ASAP_INTERNAL_FEE_PAISE)}</p>}
          <small>{words("If cancelled before pickup, the verified service fee is credited to Paustik Pay.","पिकअप से पहले रद्द करने पर सत्यापित सेवा शुल्क पौष्टिक पे में लौटेगा।","ପିକ୍‌ଅପ୍ ପୂର୍ବରୁ ବାତିଲ୍ କଲେ ଯାଞ୍ଚିତ ସେବା ଶୁଳ୍କ ପୌଷ୍ଟିକ ପେକୁ ଫେରିବ।")}</small>
          <fieldset hidden={!cash} className="tiffin-cash">
            <legend className="cash-question">{t("When will the rider receive cash?")}</legend>
            <label><input type="radio" name="cash-timing" value="pickup" checked={cashTiming === "pickup"} onChange={()=>setCashTiming("pickup")}/>{t("Cash at pickup")}</label>
            <label><input type="radio" name="cash-timing" value="dropoff" checked={cashTiming === "dropoff"} onChange={()=>setCashTiming("dropoff")}/>{t("Pay on delivery")}</label>
          </fieldset>
          <div className="tiffin-consent">
            <label>
              <input type="checkbox" key={String(small)} name="packed" required/>
              <span>{small?words("Sealed, within size limits, no restricted or fragile goods.","पैक है, सही आकार है, प्रतिबंधित या नाज़ुक सामान नहीं है।","ସିଲ୍ ହୋଇଛି, ଆକାର ସୀମା ଭିତରେ ଅଛି, ନିଷିଦ୍ଧ କିମ୍ବା ଭଙ୍ଗୁର ସାମଗ୍ରୀ ନାହିଁ।"):t("This is a sealed food tiffin for home delivery. It contains no restricted or fragile items.")}</span>
            </label>
            <label>
              <input key={cashTiming+String(business)+cash} type="checkbox" name="cash" required/>
              <span>{!cash?words("No cash due","नकद देय नहीं","ନଗଦ ଦେବାକୁ ନାହିଁ"):t(cashTiming === "dropoff" ? "I agree to pay the rider {amount} in cash at drop-off." : "I agree to pay the rider {amount} in cash at pickup.", {amount: incomeMoney(cash)})}</span>
            </label>
          </div>
          </section><button className="button" disabled={busy||locating||!!coupon&&!discount}>{business?words("Request business pickup","पिकअप बुक करें","ପିକଅପ୍ ବୁକ୍ କରନ୍ତୁ"):t("Request tiffin pickup")}</button></>}
          <button className="tiffin-help" type="button" onClick={()=>window.dispatchEvent(new Event("paustik-open-help"))}>{t("Chat with Paustik Help")} →</button>
        </form>
      </details>)}
    <div aria-live="polite">{!rows.length&&<p>{t(rider?"No nearby tiffins waiting for pickup.":"No ASAP delivery requests.")}</p>}
    {rows.filter(row=>!past(row)).map(shipmentCard)}</div>
    {mode==="sender"&&<details className="pk-tiffin-history"><summary>{language==="hi"?"पिछली डिलीवरी":language==="or"?"ପୂର୍ବ ଡେଲିଭରି":"Previous deliveries"} · {previous.length}</summary>
      {previous.length?previous.map(shipmentCard):<p>{language==="hi"?"पूरी और रद्द की गई डिलीवरी यहाँ दिखेंगी।":language==="or"?"ସମ୍ପୂର୍ଣ୍ଣ ଓ ବାତିଲ ଡେଲିଭରି ଏଠାରେ ଦେଖାଯିବ।":"Completed and cancelled tiffin requests will appear here."}</p>}
    </details>}
  </section>;
}
