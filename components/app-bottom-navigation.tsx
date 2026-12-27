"use client";
import Link from "next/link";
import {usePathname,useSearchParams} from "next/navigation";
import {Suspense,useEffect,useRef,useState,useSyncExternalStore} from "react";
import {appNavigation,activeNavigationIndex,customerBottomNavigation,customerBottomNavigationIndex,type AppRole} from "@/lib/app-navigation";
import {AppIcon} from "@/components/app-icon";
import {AsapWordmark} from "@/components/asap-delivery-brand";
import {WorkspaceOrdersShortcut} from "@/components/customer-orders-shortcut";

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
function CustomerBottomNavigation(){
 const {language,t}=useUiLanguage();
 const daily=language==="hi"?"रोज़":language==="or"?"ଦୈନିକ":"Daily";
 const weekly=language==="hi"?"साप्ताहिक":language==="or"?"ସାପ୍ତାହିକ":"Weekly";
 const dock=useDockHeight();
 const path=usePathname();
 const mode=useSearchParams().get("mode");
 const active=customerBottomNavigationIndex(path,mode);
 return <nav ref={dock} data-workspace-dock="" className="glass-dock customer-icon-dock" aria-label={t("Customer app navigation")}>{customerBottomNavigation.map((item,index)=><Link key={item.href} href={item.href} aria-label={item.label==="Meals"?t("Daily meals"):item.label==="Plans"?t("Weekly meal plans"):t(item.label)} title={item.label==="Meals"?t("Daily meals"):item.label==="Plans"?t("Weekly meal plans"):t(item.label)} aria-current={index===active?"page":undefined}><span aria-hidden="true" className="app-nav-icon">{item.label==="ASAP Delivery"?<AsapWordmark/>:<AppIcon name={item.icon}/>}</span><span className="app-nav-label">{item.label==="Meals"?daily:item.label==="Plans"?weekly:item.label==="ASAP Delivery"?"ASAP":<UiText text={item.label}/>}</span></Link>)}</nav>;
}
export function AppBottomNavigation({role}:{role:AppRole}){
 if (role === "ADMIN") return <RoleBottomNavigation role={role}/>;
 return <>
   {role !== "CUSTOMER" && <WorkspaceOrdersShortcut role={role}/>}
   {role === "CUSTOMER" ? <Suspense><CustomerBottomNavigation/></Suspense> : <RoleBottomNavigation role={role}/>}
 </>;
}
function RoleBottomNavigation({role}:{role:Exclude<AppRole,"CUSTOMER">}){
 const dock=useDockHeight();
 const path=usePathname(),hash=useSyncExternalStore(subscribe,()=>window.location.hash,()=>"");
 const [selected,setSelected]=useState<{path:string;hash:string}|null>(null);
 useEffect(()=>{const clear=()=>setSelected(null);window.addEventListener("popstate",clear);window.addEventListener("hashchange",clear);return()=>{window.removeEventListener("popstate",clear);window.removeEventListener("hashchange",clear);};},[]);
 const items=appNavigation[role],active=activeNavigationIndex(role,path,selected?.path===path?selected.hash:hash);
 return <nav ref={dock} data-workspace-dock="" className={role==="ADMIN"?"app-bottom-nav app-navigation-refresh":"glass-dock"} aria-label={role.toLowerCase().replaceAll("_"," ")+" app navigation"} style={{gridTemplateColumns:`repeat(${items.length},minmax(0,1fr))`}}>{items.map((item,index)=><Link key={item.href} href={item.href} aria-current={index===active?"page":undefined} onClick={()=>{const [target,fragment=""]=item.href.split("#");setSelected({path:target,hash:fragment?"#"+fragment:""});}}><span aria-hidden="true" className="app-nav-icon">{<AppIcon name={item.icon}/>}</span><span className="app-nav-label"><UiText text={item.label}/></span></Link>)}</nav>;
}
