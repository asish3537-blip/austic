"use client";
/* eslint-disable @next/next/no-img-element -- Private images must bypass public optimization caches. */
import {PhotoStatusBadge} from "@/components/photo-status";
import {useEffect,useState} from "react";
import {useUiLanguage} from "@/components/ui-language";

export function SharePhotos({id,photoKey}:{id:string;photoKey:string}) {
  const {t}=useUiLanguage();
  const [fallback,setFallback]=useState("");
  const [copied,setCopied]=useState(false);
  async function share(){
    const url=window.location.origin+"/asap/receive#"+id+"."+photoKey;
    try {
      if(navigator.share)await navigator.share({title:t("Delivery photos"),url});
      else {await navigator.clipboard.writeText(url);setCopied(true);}
    } catch(e) {
      if(!(e instanceof Error && e.name==="AbortError"))setFallback(url);
    }
  }
  return <div>
    <button className="button button-quiet" type="button" onClick={share}>{t("Share photos with recipient")}</button>
    <p>{t("Anyone with this link can see the photos until 24 hours after delivery. Send codes separately.")}</p>
    {copied&&<p role="status">{t("Link copied")}</p>}
    {fallback&&<input readOnly aria-label={t("Delivery photos")} onFocus={e=>e.target.select()} value={fallback}/>}
  </div>;
}

export function PhotoPanel({id,photoKey}:{id:string;photoKey?:string}) {
  const {t}=useUiLanguage();
  const [photos,setPhotos]=useState<{reference:string|null;pickup:string|null;pickupVerified:boolean;delivered:string|null;deliveredVerified:boolean}>();
  const [failed,setFailed]=useState(false);
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    async function load(){
      const response=await fetch("/api/asap/photos",{method:"POST",cache:"no-store",signal:controller.signal,
        headers:{"Content-Type":"application/json"},body:JSON.stringify({id,key:photoKey})});
      if(!response.ok)throw new Error();
      const result=await response.json();
      if(!controller.signal.aborted){setPhotos(result);setFailed(false);}
    }
    void load().catch(()=>{if(!controller.signal.aborted){setPhotos(undefined);setFailed(true);}});
    return ()=>controller.abort();
  },[id,photoKey,revision]);
  return <div className="asap-photos">
    {failed&&<p role="alert">{t("Photos unavailable.")}</p>}
    {photos?.reference&&<figure><figcaption>{t("Sender reference photo")}</figcaption><img alt={t("Sender reference photo")} src={photos.reference}/></figure>}
    {photos?.pickup?<figure><figcaption>{t("Pickup photo")} <PhotoStatusBadge status={photos.pickupVerified?"verified":"unverified"} qualifier/></figcaption><img alt={t("Pickup photo")} src={photos.pickup}/></figure>:photos&&<p>{t("Pickup photo not uploaded yet.")}</p>}
    {photos?.delivered?<figure><figcaption>{t("Drop-off photo")} <PhotoStatusBadge status={photos.deliveredVerified?"verified":"unverified"} qualifier/></figcaption><img alt={t("Drop-off photo")} src={photos.delivered}/></figure>:photos&&<p>{t("Drop-off photo not uploaded yet.")}</p>}
    <small>{t("AI visual match only; not proof of delivery or food safety.")}</small>
    {<button className="button button-quiet" type="button" onClick={()=>setRevision(v=>v+1)}>{t("Refresh photos")}</button>}
  </div>;
}

export function RecipientPhotos(){
  const [fragment,setFragment]=useState("");
  const {t}=useUiLanguage();
  useEffect(()=>{
    const read=()=>setFragment(window.location.hash.slice(1));
    read();
    window.addEventListener("hashchange",read);
    return ()=>window.removeEventListener("hashchange",read);
  },[]);
  const [id,key]=fragment.split(".");
  return id&&key?<PhotoPanel key={fragment} id={id} photoKey={key}/>:<p>{t("Open the private link from the sender.")}</p>;
}

export function PhotoDisclosure({id}:{id:string}) {
  const [open,setOpen]=useState(false);
  const {t}=useUiLanguage();
  return <details onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary>{t("Delivery photos")}</summary>
    {open&&<PhotoPanel id={id}/>}
  </details>;
}
