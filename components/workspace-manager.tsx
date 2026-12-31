"use client";
import {KitchenSetupHints} from "./kitchen-setup-hints";
import {useEffect,useState,type FormEvent} from "react";
import {LunchSchedule} from "./lunch-schedule";
import {selectedDays,normalizeWindow} from "../lib/lunch-schedule";
import styles from "./role-picker.module.css";
import Link from "next/link";
import {AppIcon} from "./app-icon";
import {WizardProgress} from "./auth-wizard";
import {useUiLanguage} from "./ui-language";
import {workspaceRoles,type WorkspaceRole} from "@/lib/role-workspace-policy";
const labels:Record<WorkspaceRole,string>={CUSTOMER:"Customer",MOTHER:"Mother Kitchen",DELIVERY_AGENT:"ASAP Delivery"};
const descriptions:Record<WorkspaceRole,string>={CUSTOMER:"Browse meals, products and your orders.",MOTHER:"Set your menu and prices. Earn from completed meal orders after approval.",DELIVERY_AGENT:"Check the fee before accepting. Earn for each completed delivery after approval."};
type RoleInfo={role:WorkspaceRole;status:string};
type WorkspaceInfo={email:string|null;profileId:string;activeRole:WorkspaceRole;roles:RoleInfo[];verified:boolean;name:string;defaults:Record<string,string>};
function draftExpiry(){ return Date.now()+3_600_000; }
export function WorkspaceManager({requestedRole,back}:{requestedRole?:WorkspaceRole;back:string}){
 const {t,language}=useUiLanguage();
 const [info,setInfo]=useState<WorkspaceInfo|null>(null),[application,setApplication]=useState<WorkspaceRole|null>(null),[pending,setPending]=useState(false),[error,setError]=useState("");
 const [reload,setReload]=useState(0);
 useEffect(()=>{const controller=new AbortController();fetch("/api/account/workspaces",{cache:"no-store",signal:controller.signal}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error);if(controller.signal.aborted)return;setInfo(d);if(requestedRole&&d.verified&&!d.roles.some((role:RoleInfo)=>role.role===requestedRole))setApplication(requestedRole);}).catch(e=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:"Roles could not load.");});return()=>controller.abort();},[requestedRole,reload]);
 async function submit(payload:object){
  if(pending)return;
  setPending(true);setError("");
  try{const response=await fetch("/api/account/workspaces",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const data=await response.json();if(!response.ok)throw Error(data.error||"Could not change role.");if(typeof data.destination!=="string"||!["/customer/dashboard","/mother/dashboard","/delivery/dashboard","/account/pending"].includes(data.destination))throw Error("Role unavailable.");if(application&&info){try{sessionStorage.removeItem("partner:"+info.profileId+":"+application);}catch{}}window.location.assign(data.destination);}
  catch(e){setError(e instanceof Error?e.message:"Could not change role.");setPending(false);}
 }
 return <main className="dashboard-shell paustik-workspace-select">
  <header className="paustik-flow-header"><Link className="text-link" href={back}>← {t("Back")}</Link><h1>{t(application?"Join Paustik":"Choose your role")}</h1><p>{t("Use one login to order, cook or deliver. Switch roles here anytime.")}</p><Link className="button button-quiet" href="/user-guide"><AppIcon name="menu"/>{language==="hi"?"उपयोगकर्ता मार्गदर्शिका":language==="or"?"ବ୍ୟବହାରକାରୀ ମାର୍ଗଦର୍ଶିକା":"User guide"} →</Link></header>
  {error&&<p className="checkout-review-error" role="alert">{t(error)} {!info&&<button className="plain-button" onClick={()=>{setError("");setReload(n=>n+1);}}>{t("Retry")}</button>}</p>}
  {!info&&!error&&<p role="status">{t("Loading roles…")}</p>}
  {info&&!info.verified&&<section className="dashboard-card"><h2>{t("Verify your email first")}</h2><p>{t("For your security, sign out and sign in using an email verification code before creating another role.")}</p><Link className="text-link" href="/account/settings">{t("Account settings")} →</Link></section>}
  {info?.email&&!application&&<p>{info.email} · <Link className="text-link" href="/account/settings#email-preferences">{t("Email preferences")}</Link></p>}
  {info&&application&&info.verified?<WorkspaceApplication key={application} role={application} info={info} busy={pending} onBack={()=>{setApplication(null);setError("");}} onSubmit={app=>void submit({action:"apply",application:app})}/>:info&&<section className={styles.roles} aria-label={t("Choose your role")}>
   {workspaceRoles.map(role=>{
     const existing=info.roles.find(r=>r.role===role);
     const active=info.activeRole===role;
     const waiting=existing?.status==="PENDING";
     const unavailable=existing&&!waiting&&existing.status!=="ACTIVE";
     const action=active?"Open":unavailable?"Unavailable":waiting?"View status":existing?"Switch role":"Apply";
     const title=t(labels[role]);
     return <article className={styles.card} key={role} data-role={role} data-current={active}>
       <div className={styles.icon}><AppIcon name={role==="MOTHER"?"meal":role==="DELIVERY_AGENT"?"jobs":"shop"}/></div>
       <div><h2>{title}</h2>
         {(active||waiting)&&<strong>{[active?"✓ "+t("Current role"):"",waiting?t("Application under review"):""].filter(Boolean).join(" · ")}</strong>}
         <p>{t(descriptions[role])}</p>
       </div>
       {active?<Link className={styles.action} aria-label={t("Open")+" "+title} href={back}>{t("Open")} →</Link>:
         <button type="button" disabled={pending||!info.verified||Boolean(unavailable)} className={styles.action}
           aria-label={t(action)+" · "+title}
           onClick={()=>existing?void submit({action:"switch",role}):setApplication(role)}>
           {t(action)}{!unavailable&&" →"}
         </button>}
     </article>;
   })}
   <small>{t("Partner applications require approval before you can accept real orders.")}</small>
  </section>}
 </main>;
}
function WorkspaceApplication({role,info,busy,onBack,onSubmit}:{role:WorkspaceRole;info:WorkspaceInfo;busy:boolean;onBack:()=>void;onSubmit:(application:object)=>void}){
 const {t}=useUiLanguage();
 const steps=role==="MOTHER"?["Kitchen","Schedule","Address","Review"]:role==="DELIVERY_AGENT"?["Vehicle","Address","Review"]:["Address","Review"];
 const draftKey="partner:"+info.profileId+":"+role;
 const [step,setStep]=useState(-1),[values,setValues]=useState<Record<string,string>>(()=>{
   const initial={...info.defaults,deliveryName:info.name};
   try{
     const saved=JSON.parse(sessionStorage.getItem(draftKey)||"null");
     if(saved?.expires>Date.now()&&saved?.values)return {...initial,...saved.values};
   }catch{/* Storage is optional. */}
   return initial;
 });
 const [completed,setCompleted]=useState<string[]>(()=>{
   try{
     const saved=JSON.parse(sessionStorage.getItem(draftKey)||"null");
     if(saved?.expires>Date.now()&&Array.isArray(saved.completed))return saved.completed.filter((name:string)=>name!=="Schedule"||(selectedDays(values.availableDays).length>0&&normalizeWindow(values.lunchWindow)));
   }catch{/* Start with a fresh form. */}
   return [];
 });
 const sections=steps.slice(0,-1);
 const complete=sections.every(name=>completed.includes(name));
 const storeDraft=(nextValues:Record<string,string>,done:string[])=>{
   try{sessionStorage.setItem(draftKey,JSON.stringify({values:nextValues,completed:done,expires:draftExpiry()}));}catch{/* Keep this page usable without storage. */}
 };
 const last=step===steps.length-1;
 function next(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return;
  if(last&&complete){
   const {phone,addressLine1,locality,city,pinCode}=values;
   const data={role,phone,addressLine1,locality,city,pinCode};
   onSubmit(role==="MOTHER"?{...data,kitchenName:values.kitchenName,cuisine:values.cuisine,capacityPerDay:Number(values.capacityPerDay),availableDays:values.availableDays,lunchWindow:values.lunchWindow}:role==="DELIVERY_AGENT"?{...data,deliveryName:values.deliveryName,vehicleType:values.vehicleType}:data);return;
  }
  const data=Object.fromEntries(new FormData(e.currentTarget));
  const updated={...values,...Object.fromEntries(Object.entries(data).map(([k,v])=>[k,String(v)]))};
  const done=[...new Set([...completed,steps[step]])];
  setValues(updated);setCompleted(done);storeDraft(updated,done);
  setStep(-1);
 }
 const field=(name:string,label:string,props:React.InputHTMLAttributes<HTMLInputElement>={})=><label className="field" key={name}>{t(label)}<input name={name} value={values[name]||""} onChange={e=>{const value=e.currentTarget.value;setCompleted(c=>c.filter(n=>n!==steps[step]));setValues(v=>({...v,[name]:value}));}} required {...props}/></label>;
 if(step<0)return <section className="dashboard-card auth-guided-flow">
   <h2>{t(labels[role])}</h2><p>{t(descriptions[role])}</p>
   {info.email&&<p dir="auto">{info.email}</p>}
   <p>{info.name} · {completed.length}/{sections.length}</p>
   {sections.map((name,index)=><button key={name} type="button" className="button button-quiet" style={{width:"100%",marginBottom:10}} onClick={()=>setStep(index)}>
     {completed.includes(name)?"✓ ":""}{t(name)} · {t(completed.includes(name)?"Edit":"Add details")} →
   </button>)}
   {role!=="CUSTOMER"&&<p>{t(role==="MOTHER"?"Submit for admin approval. Then set your pickup pin and add meals to your menu.":"Submit for admin approval. Then choose nearby delivery jobs.")}</p>}
   <p>{t("Completed steps stay in this tab for one hour.")}</p>
   <div className="auth-wizard-actions"><button className="auth-wizard-back" onClick={onBack}>{t("Back")}</button>
   <button className="button" disabled={!complete||busy} onClick={()=>setStep(steps.length-1)}>{t("Review")} →</button></div>
 </section>;
 return <section className="paustik-role-application auth-guided-flow"><h2>{t(labels[role])}</h2>{info.email&&<label>{t("Email address")}<input type="email" readOnly value={info.email}/></label>}<WizardProgress steps={steps} current={step}/><form key={step} onSubmit={next} className="auth-wizard-form" aria-busy={busy}>
  <h3 className="auth-step-heading">{t(steps[step])}</h3>
  <div className="paustik-role-fields">
   {steps[step]==="Kitchen"&&<><KitchenSetupHints select={cuisine=>{setCompleted(c=>c.filter(n=>n!=="Kitchen"));setValues(v=>({...v,cuisine}));}}/>{field("kitchenName","Kitchen name",{minLength:2,maxLength:120})}{field("cuisine","Cooking specialties",{minLength:2,maxLength:80})}{field("capacityPerDay","Meals you can prepare per day",{type:"number",min:1,max:300})}</>}
   {steps[step]==="Schedule"&&<LunchSchedule initial={values} onEdit={fields=>{
     setCompleted(c=>c.filter(n=>n!=="Schedule"));
     setValues(v=>({...v,...fields}));
   }}/>} 
   {steps[step]==="Vehicle"&&field("deliveryName","Delivery partner name",{minLength:2,maxLength:100,pattern:".*\\S.*\\S.*"})}
   {steps[step]==="Vehicle"&&<label className="field">{t("Vehicle type")}<select name="vehicleType" value={values.vehicleType||""} onChange={e=>{const value=e.currentTarget.value;setCompleted(c=>c.filter(n=>n!==steps[step]));setValues(v=>({...v,vehicleType:value}));}} required><option value="" disabled>{t("Select vehicle")}</option>{["Bicycle","Scooter","Motorcycle","Car","Other"].map(v=><option key={v} value={v}>{t(v)}</option>)}</select></label>}
   {steps[step]==="Address"&&<>{field("phone","Delivery contact number",{type:"tel",minLength:7,maxLength:24})}{field("addressLine1","Street address",{minLength:3,maxLength:160})}{field("locality","Locality / neighbourhood",{minLength:2,maxLength:100})}{field("city","City",{minLength:2,maxLength:100})}{field("pinCode","PIN code",{minLength:4,maxLength:12,pattern:"[0-9A-Za-z -]{4,12}"})}</>}
   {last&&<div className="paustik-workspace-review"><p><strong>{role==="DELIVERY_AGENT"?values.deliveryName:info.name}</strong> · {t("Existing verified login")}</p>{role==="MOTHER"&&<p>{values.kitchenName} · {values.cuisine} · {values.capacityPerDay} {t("meals per day")}</p>}{role==="DELIVERY_AGENT"&&<p>{values.vehicleType}</p>}{role==="MOTHER"&&<p>{values.availableDays} · {values.lunchWindow}</p>}<p>{values.phone}</p><p>{values.addressLine1}, {values.locality}, {values.city} {values.pinCode}</p><p>{t(role==="CUSTOMER"?"Your customer profile will open immediately.":"Your application will open for review. You can switch back to your customer profile anytime.")}</p></div>}
  </div>
  <div className="auth-wizard-actions"><button type="button" className="auth-wizard-back" disabled={busy} onClick={()=>setStep(-1)}>← {t("Back")}</button><button type="submit" disabled={busy} className="button form-submit">{t(busy?"Saving…":last?"Submit application":"Save details")} →</button></div>
 </form></section>;
}
