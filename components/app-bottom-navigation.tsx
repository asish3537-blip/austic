"use client";
import Link from "next/link";
import {usePathname,useSearchParams} from "next/navigation";
import {Suspense,createContext,useContext,useEffect,useId,useRef,useState,useSyncExternalStore,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {appNavigation,activeNavigationIndex,customerBottomNavigation,customerBottomNavigationIndex,type AppRole} from "@/lib/app-navigation";
import {AsapWordmark} from "./asap-delivery-brand";
import {AppIcon} from "@/components/app-icon";
import {UiText,useUiLanguage} from "@/components/ui-language";
import {useNotificationSound} from "@/components/nearby-delivery-bell";
import "@/lib/notification-sound-copy";
import "@/lib/workspace-refinement-copy";

// The actual dock remains in the role layout. Its single trigger is rendered
// in the signed-in utility row, regardless of the route's layout boundary.
const DockSlotContext=createContext<{target:HTMLDivElement|null;setTarget:(node:HTMLDivElement|null)=>void}|null>(null);
export function WorkspaceDockProvider({children}:{children:ReactNode}){
 const [target,setTarget]=useState<HTMLDivElement|null>(null);
 return <DockSlotContext.Provider value={{target,setTarget}}>{children}</DockSlotContext.Provider>;
}
export function WorkspaceDockTriggerSlot(){
 const slot=useContext(DockSlotContext);
 return <div className="workspace-dock-slot" ref={slot?.setTarget}/>;
}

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

/** One disclosure and one menu. The shared row hosts the same trigger after
 * hydration; a standalone dock still works if no signed-in row is mounted. */
export function WorkspaceDock({className,label,count,children,videoControl,soundControls=false}:{className:string;label:string;count:number;children:(close:()=>void)=>ReactNode;videoControl?:string;soundControls?:boolean}){
 const {t}=useUiLanguage();
 const dock=useDockHeight();
 const slot=useContext(DockSlotContext)?.target;
 const trigger=useRef<HTMLButtonElement>(null);
 const menuId=useId();
 const [expanded,setExpanded]=useState(false);
 const close=()=>setExpanded(false);
 useEffect(()=>{
   if(!expanded)return;
   // Destinations precede the portal trigger in DOM order. Move focus to
   // the first destination so keyboard users can use the open menu.
   dock.current?.querySelector<HTMLAnchorElement>(".workspace-dock-grid a")?.focus({preventScroll:true});
   const outside=(event:PointerEvent)=>{
     const target=event.target;
     if(target instanceof Node&&!dock.current?.contains(target)&&!trigger.current?.contains(target))setExpanded(false);
   };
   document.addEventListener("pointerdown",outside);
   return ()=>document.removeEventListener("pointerdown",outside);
 },[expanded,dock]);
 const toggle=<button ref={trigger} className="workspace-dock-toggle" type="button" aria-expanded={expanded} aria-controls={menuId} aria-label={t(expanded?"Hide more options":"More options")} title={t(expanded?"Hide more options":"More options")} onClick={()=>setExpanded(value=>!value)}>
    <span className="workspace-dock-handle"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true"><path className="workspace-more-chevron" d={expanded?"m8 5 4 4 4-4":"m8 9 4-4 4 4"} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"/><g fill="currentColor"><circle cx="5" cy="16" r="1.7"/><circle cx="12" cy="16" r="1.7"/><circle cx="19" cy="16" r="1.7"/></g></svg><span className="workspace-dock-label"><UiText text="More"/></span></span>
   </button>;
 return <nav ref={dock} data-workspace-dock="" data-inline-trigger={slot?"true":undefined} data-expanded={expanded} className={className+" workspace-collapsible-dock"} aria-label={label}
   onKeyDown={event=>{if(event.key==="Escape"&&expanded){event.preventDefault();close();trigger.current?.focus();}}}>
   <div className="workspace-dock-grid" id={menuId} hidden={!expanded} style={{gridTemplateColumns:`repeat(${count},minmax(0,1fr))`}}>
    {children(close)}
    {(videoControl||soundControls)&&<div className="workspace-dock-preferences" role="group" aria-label={t("Preferences")}>
     {videoControl&&<div id={videoControl} className="workspace-dock-video"/>}
     {soundControls&&<DockSoundControl/>}
    </div>}
   </div>
   {slot?createPortal(toggle,slot):toggle}
 </nav>;
}

function DockSoundControl(){
 const {t}=useUiLanguage(),sound=useNotificationSound();
 const enabled=sound.status==="on";
 return <div className="workspace-dock-sound"><button type="button" aria-pressed={enabled} aria-label={t(enabled?"Mute delivery sound":"Enable sound")} onClick={()=>void sound.toggle()}><AppIcon name="bell"/><span>{t(enabled?"Sound on":"Sound off")}</span></button>{sound.status==="unavailable"&&<small role="status"><UiText text="Sound could not start. Check your browser audio settings."/></small>}</div>;
}
function CustomerBottomNavigation(){
 const {language,t}=useUiLanguage();
 const daily=language==="hi"?"रोज़":language==="or"?"ଦୈନିକ":"Daily";
 const weekly=language==="hi"?"साप्ताहिक":language==="or"?"ସାପ୍ତାହିକ":"Weekly";
 const path=usePathname();
 const mode=useSearchParams().get("mode");
 const active=customerBottomNavigationIndex(path,mode);
 const destinations=[2,1,3] as const;
 return <WorkspaceDock className="glass-dock customer-icon-dock" label={t("Customer app navigation")} count={destinations.length+5} soundControls >{close=><>{destinations.map(index=>{const item=customerBottomNavigation[index];return <Link key={item.href} href={item.href} aria-label={item.label==="Meals"?t("Daily meals"):item.label==="Plans"?t("Weekly meal plans"):t(item.label)} title={item.label==="Meals"?t("Daily meals"):item.label==="Plans"?t("Weekly meal plans"):t(item.label)} aria-current={index===active?"page":undefined} onClick={close}><span aria-hidden="true" className="app-nav-icon"><AppIcon name={item.icon}/></span><span className="app-nav-label">{item.label==="Meals"?daily:item.label==="Plans"?weekly:<UiText text={item.label}/>}</span></Link>})}<Link href="/customer/marketplace" onClick={close}><span className="app-nav-icon"><AppIcon name="shop"/></span><span className="app-nav-label"><UiText text="Paustik Pantry"/></span></Link><Link href="/asap" onClick={close} aria-label={t("ASAP Delivery")}><span className="app-nav-icon footer-asap-brand"><AsapWordmark/></span><span className="app-nav-label"><UiText text="Delivery"/></span></Link><Link href="/scoofoo/app" onClick={close}><span className="app-nav-icon"><AppIcon name="school"/></span><span className="app-nav-label">Scoofoo</span></Link><Link href="/account/workspaces" onClick={close}><span className="app-nav-icon"><AppIcon name="people"/></span><span className="app-nav-label"><UiText text="Switch role"/></span></Link><Link href="/customer/dashboard#customer-feedback" onClick={close}><span className="app-nav-icon"><AppIcon name="help"/></span><span className="app-nav-label"><UiText text="Feedback"/></span></Link></>}</WorkspaceDock>;
}
export function AppBottomNavigation({role}:{role:AppRole}){
 if (role === "ADMIN") return <RoleBottomNavigation role={role}/>;
 return <>
   {role === "CUSTOMER" ? <Suspense><CustomerBottomNavigation/></Suspense> : <RoleBottomNavigation role={role}/>}
 </>;
}
function RoleBottomNavigation({role}:{role:Exclude<AppRole,"CUSTOMER">}){
 const {t}=useUiLanguage();
 const path=usePathname(),hash=useSyncExternalStore(subscribe,()=>window.location.hash,()=>"");
 const [selected,setSelected]=useState<{path:string;hash:string}|null>(null);
 useEffect(()=>{const clear=()=>setSelected(null);window.addEventListener("popstate",clear);window.addEventListener("hashchange",clear);return()=>{window.removeEventListener("popstate",clear);window.removeEventListener("hashchange",clear);};},[]);
 const items=appNavigation[role],active=activeNavigationIndex(role,path,selected?.path===path?selected.hash:hash);
 return <WorkspaceDock className={role==="ADMIN"?"app-bottom-nav app-navigation-refresh":"glass-dock"} label={role.toLowerCase().replaceAll("_"," ")+" app navigation"} count={items.length+(role==="ADMIN"?0:2)} soundControls={role!=="ADMIN"} videoControl={(role==="MOTHER"&&path==="/mother/dashboard"||role==="DELIVERY_AGENT"&&path==="/delivery/dashboard")?"partner-video-control":undefined}>{close=><>{items.map((item,index)=><Link key={item.href} href={item.href} aria-current={index===active?"page":undefined} onClick={()=>{const [target,fragment=""]=item.href.split("#");setSelected({path:target,hash:fragment?"#"+fragment:""});close();}}><span aria-hidden="true" className="app-nav-icon">{<AppIcon name={item.icon}/>}</span><span className="app-nav-label"><UiText text={item.label}/></span></Link>)}{role!=="ADMIN"&&<Link href={role==="MOTHER"?"/mother/dashboard#kitchen-delivery-management":"/delivery/dashboard#asap-deliveries"} onClick={()=>{const id=role==="MOTHER"?"kitchen-delivery-management":"asap-deliveries";for(let group=document.getElementById(id)?.closest<HTMLDetailsElement>("details");group;group=group.parentElement?.closest<HTMLDetailsElement>("details")??null)group.open=true;close();}} aria-label={t("ASAP Delivery")}><span className="app-nav-icon footer-asap-brand"><AsapWordmark/></span><span className="app-nav-label"><UiText text="Delivery"/></span></Link>}{role!=="ADMIN"&&<Link href="/account/workspaces" onClick={close}><span className="app-nav-icon"><AppIcon name="people"/></span><span className="app-nav-label"><UiText text="Switch role"/></span></Link>}</>}</WorkspaceDock>;
}
