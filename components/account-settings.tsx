"use client";
import {useEffect,useState,type FormEvent} from "react";
import {KitchenAvatar} from "@/components/kitchen-avatar";
import {useRouter} from "next/navigation";
import {useOfferWords} from "./coupon-shelf";
import {UiText} from "@/components/ui-language";
type Profile={name:string;email:string;phone:string|null;deliveryPhone?:string|null;role:string;avatarImage:string|null};
export function AccountSettings(){const [profile,setProfile]=useState<Profile|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[problem,setProblem]=useState("");const router=useRouter();const words=useOfferWords();
 useEffect(()=>{const c=new AbortController();fetch("/api/account/profile",{cache:"no-store",signal:c.signal}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||"Profile could not load.");setProfile(d.profile);}).catch(e=>{if(!c.signal.aborted)setProblem(e.message);});return()=>c.abort();},[]);
 async function save(data:{name?:string;deliveryPhone?:string;avatarImage?:string|null}){const r=await fetch("/api/account/profile",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)}),d=await r.json();if(!r.ok)throw Error(d.error||"Profile could not save.");setProfile(d.profile);setMessage(d.message);window.dispatchEvent(new CustomEvent("paustik-profile-updated",{detail:d.profile}));router.refresh();}
 async function nameSave(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);setBusy(true);setMessage("");setProblem("");try{const phone=String(f.get("deliveryPhone")||"").trim();await save({name:String(f.get("name")),...(phone && phone!==(profile?.deliveryPhone||profile?.phone)?{deliveryPhone:phone}:{})});}catch(e){setProblem(e instanceof Error?e.message:"Could not save.");}finally{setBusy(false);}}
 async function photo(file:File|null){setBusy(true);setMessage("");setProblem("");try{let image:string|null=null;if(file){if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>12*1024*1024)throw Error("Choose PNG, JPG or WebP up to 12 MB.");const b=await decodePhoto(file);try{const canvas=document.createElement("canvas");canvas.width=canvas.height=192;const c=canvas.getContext("2d");if(!c)throw Error("Photo editing is unavailable on this device.");c.fillStyle="#fffdf8";c.fillRect(0,0,192,192);const scale=Math.max(192/b.width,192/b.height),w=b.width*scale,h=b.height*scale;c.drawImage(b,(192-w)/2,(192-h)/2,w,h);image=canvas.toDataURL("image/png");}finally{if("close" in b)b.close();}}await save({avatarImage:image});}catch(e){setProblem(e instanceof Error?e.message:"Photo could not save.");}finally{setBusy(false);}}
 return <section id="profile" className="account-settings-card"><span className="eyebrow"><UiText text="My profile"/></span><h2><UiText text="Make yourself at home"/></h2>{problem&&<p role="alert"><UiText text={problem}/></p>}{message&&<p role="status"><UiText text={message}/></p>}{profile?<><div className="profile-photo-editor"><KitchenAvatar name={profile.name} image={profile.avatarImage??undefined}/><div><label className="button button-small profile-upload"><UiText text={busy?"Saving…":"Upload photo"}/><input aria-label="Upload profile photo" type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void photo(file);}}/></label>{profile.avatarImage&&<button className="plain-button" type="button" disabled={busy} onClick={()=>void photo(null)}><UiText text={"Remove photo"}/></button>}<small><UiText text={"PNG, JPG or WebP · up to 5 MB. Shown in your own account."}/></small></div></div><form className="workspace-form" onSubmit={nameSave}><label><UiText text="Full name"/><input name="name" defaultValue={profile.name} minLength={2} maxLength={80} required/></label><label><UiText text="Email address"/><input value={profile.email} readOnly type="email"/></label><label>{words("Delivery contact number","डिलीवरी संपर्क नंबर","ଡେଲିଭରି ଯୋଗାଯୋଗ ନମ୍ବର")}<input type="tel" autoComplete="tel" name="deliveryPhone" maxLength={24} defaultValue={profile.deliveryPhone||profile.phone||""} required={!!(profile.deliveryPhone||profile.phone)}/></label><small>{words("Sign-in stays unchanged. For a different recipient, edit the delivery address.","साइन इन नहीं बदलेगा। अन्य प्राप्तकर्ता के लिए डिलीवरी पता बदलें।","ସାଇନ୍ ଇନ୍ ବଦଳିବ ନାହିଁ। ଅନ୍ୟ ପ୍ରାପ୍ତକର୍ତ୍ତା ପାଇଁ ଡେଲିଭରି ଠିକଣା ବଦଳାନ୍ତୁ।")}</small><button className="button button-small" disabled={busy}><UiText text="Save profile"/></button></form></>:!problem&&<p><UiText text={"Loading your profile…"}/></p>}</section>;
}

async function decodePhoto(file:File){
 if(typeof createImageBitmap==="function"){
  try{return await createImageBitmap(file,{resizeWidth:768,resizeQuality:"high"});}catch{}
 }
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();
  image.src=url;
  await image.decode();
  return image;
 }finally{URL.revokeObjectURL(url);}
}
