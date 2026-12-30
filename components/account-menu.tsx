"use client";
import {AppUpdateControl} from "@/components/app-update-control";
import Link from "next/link";
import {useEffect,useId,useRef,useState} from "react";
import {KitchenAvatar} from "@/components/kitchen-avatar";
import {UiText,useUiLanguage} from "@/components/ui-language";
import {SignOutButton} from "@/components/sign-out-button";
import {ContactId} from "./contact-id";
export function AccountMenu({name,role}:{name:string;role:string}){
 const {t,language}=useUiLanguage();
 const local=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 const settings=local("Profile & settings","प्रोफ़ाइल और सेटिंग्स","ପ୍ରୋଫାଇଲ୍ ଓ ସେଟିଂସ୍");
 const [profile,setProfile]=useState({contactId:null as string|null,name,avatarImage:null as string|null}),[open,setOpen]=useState(false);const ref=useRef<HTMLDivElement>(null),button=useRef<HTMLButtonElement>(null),id=useId();
 useEffect(()=>{const c=new AbortController();fetch("/api/account/profile",{cache:"no-store",signal:c.signal}).then(r=>r.ok?r.json():null).then(d=>{if(d?.profile)setProfile(d.profile);}).catch(()=>{});const update=(e:Event)=>{const p=(e as CustomEvent).detail;if(p){c.abort();setProfile(p);}};window.addEventListener("paustik-profile-updated",update);return()=>{c.abort();window.removeEventListener("paustik-profile-updated",update);};},[]);
 useEffect(()=>{if(!open)return;const outside=(e:Event)=>{if(e.target instanceof Node&&!ref.current?.contains(e.target))setOpen(false);};const key=(e:KeyboardEvent)=>{if(e.key==="Escape"){setOpen(false);button.current?.focus();}};document.addEventListener("pointerdown",outside);document.addEventListener("focusin",outside);document.addEventListener("keydown",key);return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("focusin",outside);document.removeEventListener("keydown",key);};},[open]);
 return <div className="account-menu" ref={ref}><button className="account-trigger" ref={button} type="button" aria-label={t("Open your profile")} aria-expanded={open} aria-controls={id} onClick={()=>setOpen(!open)}><KitchenAvatar name={profile.name} image={profile.avatarImage??undefined}/><span><small><UiText text="My account"/></small><strong>{profile.name.split(" ")[0]}</strong></span><span aria-hidden="true">⌄</span></button>
 {open&&<section className="account-popover" id={id} aria-label={t("My account")}>
   <nav aria-label={t("My account")} onClick={e=>{if(e.target instanceof Element&&e.target.closest("a"))setOpen(false);}}>
     <Link href="/account/settings" className="account-menu-person">
       <KitchenAvatar name={profile.name} image={profile.avatarImage??undefined}/>
       <div><strong>{profile.name}</strong><small>{role==="DELIVERY_AGENT"?t("Accept delivery"):role==="MOTHER"?t("Mother Kitchen"):role==="CUSTOMER"?t("Customer"):settings}</small></div>
       <span aria-hidden="true">›</span>
     </Link>
     <ContactId key={profile.contactId} code={profile.contactId}/>
     <Link href="/account/settings">{settings}</Link>
     {role==="CUSTOMER"&&<Link href="/customer/orders#order-history"><UiText text="Orders & history"/></Link>}
     {role==="MOTHER"&&<Link href="/mother/bulk"><UiText text="Bulk bookings"/></Link>}
     {role==="DELIVERY_AGENT"&&<Link href="/delivery/dashboard#school-deliveries">SCOFOO · {local("School pickups","स्कूल पिकअप","ସ୍କୁଲ୍ ପିକଅପ୍")}</Link>}
     {role==="ADMIN"&&<Link href="/school-desk"><UiText text="School reception desk"/></Link>}
     {role!=="ADMIN"&&<Link href="/account/workspaces"><UiText text="Switch role"/></Link>}
     <Link href="/user-guide">{local("User guide","उपयोगकर्ता मार्गदर्शिका","ବ୍ୟବହାରକାରୀ ମାର୍ଗଦର୍ଶିକା")}</Link>
     <Link href="/help"><UiText text="Help"/></Link>
     <details className="account-extras">
       <summary>{local("More options","अन्य विकल्प","ଅଧିକ ବିକଳ୍ପ")}</summary>
       {role==="CUSTOMER"&&<Link href="/customer/bulk"><UiText text="Bulk meal bookings"/></Link>}
       {role==="MOTHER"&&<Link href="/mother/quality"><UiText text="Quality & evidence"/></Link>}
       {["CUSTOMER","MOTHER"].includes(role)&&<Link href="/asap"><UiText text="ASAP Delivery"/></Link>}
       {role==="ADMIN"&&<Link href="/school-tiffins">SCOFOO</Link>}
       {role==="CUSTOMER"&&<Link href="/account/settings#email-preferences"><UiText text="Email preferences"/></Link>}
       <Link href="/feedback">{local("Feedback","सुझाव","ମତାମତ")}</Link>
       <Link href="/install">{local("Download Paustik","Paustik डाउनलोड करें","Paustik ଡାଉନଲୋଡ୍ କରନ୍ତୁ")}</Link>
       <AppUpdateControl/>
     </details>
   </nav>
   <SignOutButton/>
 </section>}
 </div>;
}
