"use client";
/* eslint-disable @next/next/no-img-element -- Private order evidence must bypass public image caches. */
import {useEffect,useState} from "react";
import {UiText,UiDate,useUiLanguage} from "@/components/ui-language";
import {orderPhotoLabels,type OrderPhotoStage} from "@/lib/order-photo-policy";
import {OrderMilestoneList} from "@/components/order-milestones";
import {PhotoStatusBadge} from "@/components/photo-status";
type Photo={stage:string;createdAt:string;url:string;verified?:boolean};
export function OrderProgressPanel({initiallyOpen=false,...props}:Parameters<typeof OrderProgress>[0]&{initiallyOpen?:boolean}){
 const [open,setOpen]=useState(initiallyOpen);
 return <details className="milestones-panel" open={open} onToggle={event=>setOpen(event.currentTarget.open)}><summary><UiText text="Order progress"/></summary>{open&&<OrderProgress {...props}/>}</details>;
}
export function OrderProgress({orderId,status,events,pilot=false}:{orderId:string;status:string;events:{status:string;at:string}[];pilot?:boolean}){
 const {t}=useUiLanguage();
 const [photos,setPhotos]=useState<Photo[]|null>(null),[error,setError]=useState(false),[revision,setRevision]=useState(0);
 useEffect(()=>{const controller=new AbortController();
  void fetch("/api/order-photos?orderId="+encodeURIComponent(orderId)+(pilot?"&pilot=1":""),{cache:"no-store",signal:controller.signal}).then(async response=>{if(!response.ok)throw Error();return response.json();}).then(data=>{if(!controller.signal.aborted){setPhotos(data.photos);setError(false);}}).catch(()=>{if(!controller.signal.aborted)setError(true);});
  return()=>controller.abort();
 },[orderId,revision,events,pilot]);
 return <section aria-label={t("Order progress")} className="order-progress"><OrderMilestoneList status={status} events={events} renderPhoto={(photoStage,state)=>{
  const photo=photos?.find(p=>p.stage===photoStage);
  const required=photoStage!=="PREPARED"&&["current","passed","recorded"].includes(state)&&!pilot;
  return <div className="timeline-photo">{photoStage==="HANDOVER"&&<small><UiText text="Packed parcel at courier handover"/></small>}<span><UiText text={orderPhotoLabels[photoStage as OrderPhotoStage]}/></span>
    {photo?<><a href={photo.url} target="_blank" rel="noopener noreferrer"><img key={revision+photo.url} src={photo.url} alt={t(orderPhotoLabels[photoStage as OrderPhotoStage])} width={320} height={220} loading="lazy" decoding="async" onError={()=>setError(true)}/></a><PhotoStatusBadge status={photo.verified?"verified":"unverified"} qualifier/><small><UiText text="Uploaded"/> <UiDate value={photo.createdAt}/> <UiText text="IST"/></small></>:error?<PhotoStatusBadge status="unavailable"/>:photos?<PhotoStatusBadge status={required?"required":"pending"}/>:<p><UiText text="Loading photos…"/></p>}
  </div>;
 }} />{error&&<p role="status"><UiText text="Photos could not load. Retry below."/></p>}<button type="button" className="button button-small" onClick={()=>setRevision(n=>n+1)}><UiText text="Refresh photos"/></button><p className="timeline-photo-note"><UiText text="Photo verification is an AI visual match, not food safety certification or proof of delivery."/></p></section>;
}
