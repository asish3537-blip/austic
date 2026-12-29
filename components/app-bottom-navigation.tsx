"use client";
import Link from "next/link";
import {usePathname,useSearchParams} from "next/navigation";
import {Suspense,useEffect,useId,useRef,useState,useSyncExternalStore,type ReactNode} from "react";
import {appNavigation,activeNavigationIndex,customerBottomNavigation,customerBottomNavigationIndex,type AppRole} from "@/lib/app-navigation";
import {AppIcon} from "@/components/app-icon";
import {AsapWordmark} from "@/components/asap-delivery-brand";
import {UiText,useUiLanguage} from "@/components/ui-language";

const subscribe=(fn:()=>void)=>{window.addEventListener("hashchange",fn);window.addEventListener("popstate",fn);return()=>{window.removeEventListener("hashchange",fn);window.removeEventListener("popstate",fn);};};
function useDockHeight() {
 const ref=useRef<HTMLElement>(null);
 useEffect(()=>{
   const dock=ref.current;
   if(!dock) return;
   const root=document.documentElement;
   const measure=()=>root.style.setProperty("--paustik-dock-height",dock.getBoundingClientRect().height+"px");
   measure();
   const observer=new ResizeObserver(measure);
   observer.observe(dock);
   return ()=>{observer.disconnect();root.style.removeProperty("--paustik-dock-height");};
 },[]);
 return ref;
}

/** The menu handle stays in the same place; only the actual menu expands above it.
 * Closed destinations are hidden from both pointer and keyboard navigation. */
export function WorkspaceDock({className,label,count,children}:{className:string;label:string;count:number;children:(close:()=>void)=>ReactNode}){
 const {t}=useUiLanguage();
 const dock=useDockHeight();
 const trigger=useRef<HTMLButtonElement>(null);
 const menuId=useId();
 const [expanded,setExpanded]=useState(false);
 const close=()=>setExpanded(false);
 return <nav ref={dock} data-workspace-dock="" data-expanded={expanded} className={className+" workspace-collapsible-dock"} aria-label={label}
   onKeyDown={event=>{if(event.key==="Escape"&&expanded){event.preventDefault();close();trigger.current?.focus();}}}>
   <div className="workspace-dock-grid" id={menuId} hidden={!expanded} style={{gridTemplateColumns:`repeat(${count},minmax(0,1fr))`}}>
    {children(close)}
   </div>
   <button ref={trigger} className="workspace-dock-toggle" type="button" aria-expanded={expanded} aria-controls={menuId} aria-label={t(expanded?"Hide footer menu":"Show footer menu")} title={t(expanded?"Hide footer menu":"Show footer menu")} onClick={()=>setExpanded(value=>!value)}>
    <span className="workspace-dock-handle"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={expanded?"m6 9 6 6 6-6":"m6 15 6-6 6 6"}/></svg><UiText text="Menu"/></span>
   </button>
 </nav>;
}

function CustomerBottomNavigation(){
 const {language,t}=useUiLanguage();
 const daily=language==="hi"?"रोज़":language==="or"?"ଦୈନିକ":"Daily";
 const weekly=language==="hi"?"साप्ताहिक":language==="or"?"ସାପ୍ତାହିକ":"Weekly";
 const path=usePathname();
 const mode=useSearchParams().get("mode");
 const active=customerBottomNavigationIndex(path,mode);
 return <WorkspaceDock className="glass-dock customer-icon-dock" label={t("Customer app navigation")} count={customerBottomNavigation.length}>{close=>customerBottomNavigation.map((item,index)=><Link key={item.href} href={item.href} aria-label={item.label==="Meals"?t("Daily meals"):item.label==="Plans"?t("Weekly meal plans"):t(item.label)} title={item.label==="Meals"?t("Daily meals"):item.label==="Plans"?t("Weekly meal plans"):t(item.label)} aria-current={index===active?"page":undefined} onClick={close}><span aria-hidden="true" className="app-nav-icon">{item.label==="ASAP Delivery"?<AsapWordmark/>:<AppIcon name={item.icon}/>}</span><span className="app-nav-label">{item.label==="Meals"?daily:item.label==="Plans"?weekly:item.label==="ASAP Delivery"?"ASAP":<UiText text={item.label}/>}</span></Link>)}</WorkspaceDock>;
}
export function AppBottomNavigation({role}:{role:AppRole}){
 if (role === "ADMIN") return <RoleBottomNavigation role={role}/>;
 return <>
   {role === "CUSTOMER" ? <Suspense><CustomerBottomNavigation/></Suspense> : <RoleBottomNavigation role={role}/>}
 </>;
}
function RoleBottomNavigation({role}:{role:Exclude<AppRole,"CUSTOMER">}){
 const path=usePathname(),hash=useSyncExternalStore(subscribe,()=>window.location.hash,()=>"");
 const [selected,setSelected]=useState<{path:string;hash:string}|null>(null);
 useEffect(()=>{const clear=()=>setSelected(null);window.addEventListener("popstate",clear);window.addEventListener("hashchange",clear);return()=>{window.removeEventListener("popstate",clear);window.removeEventListener("hashchange",clear);};},[]);
 const items=appNavigation[role],active=activeNavigationIndex(role,path,selected?.path===path?selected.hash:hash);
 return <WorkspaceDock className={role==="ADMIN"?"app-bottom-nav app-navigation-refresh":"glass-dock"} label={role.toLowerCase().replaceAll("_"," ")+" app navigation"} count={items.length}>{close=>items.map((item,index)=><Link key={item.href} href={item.href} aria-current={index===active?"page":undefined} onClick={()=>{const [target,fragment=""]=item.href.split("#");setSelected({path:target,hash:fragment?"#"+fragment:""});close();}}><span aria-hidden="true" className="app-nav-icon">{<AppIcon name={item.icon}/>}</span><span className="app-nav-label"><UiText text={item.label}/></span></Link>)}</WorkspaceDock>;
}
