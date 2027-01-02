"use client";
import { NotificationActiveWork, ActiveWorkPayment, WorkspaceOrdersLink } from "@/components/notification-active-work";
import type { ActiveWork } from "@/lib/active-work";
import {NotificationFeedTabs} from "@/components/notification-feed-tabs";
import {useOrderGreeting} from "./order-greeting";
import {UiText,UiDate,useUiLanguage} from "@/components/ui-language";

import Link from "next/link";
import {recentNotificationOrders} from "@/lib/notification-feed";
import "@/lib/notification-sound-copy";
import {useNotificationSound} from "@/components/nearby-delivery-bell";
import "@/lib/mother-demand-copy";
import {AppIcon} from "@/components/app-icon";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
const subscribeSupport = () => () => {};
const pushSupported = () => window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
function subscriptionData(sub: PushSubscription) {
  const encode = (name: "auth" | "p256dh") => {
    const raw = sub.getKey(name);
    if (!raw) throw new Error("This browser did not supply notification keys. Try the installed Android app.");
    return btoa(String.fromCharCode(...new Uint8Array(raw))).replaceAll("+","-").replaceAll("/","_").replace(/=+$/, "");
  };
  return { endpoint: sub.endpoint, keys: { auth: encode("auth"), p256dh: encode("p256dh") } };
}
const PUSH_OFF = "paustik-device-push-off";
const pushPreferenceEvent = "paustik-push-preference-changed";
let inFlightAutomaticPush: Promise<Response> | null = null;
function automaticPushAllowed() {
  try { return localStorage.getItem(PUSH_OFF) !== "1"; } catch { return false; }
}
function savePushPreference(enabled: boolean) {
  try {
    if (enabled) localStorage.removeItem(PUSH_OFF);
    else localStorage.setItem(PUSH_OFF, "1");
  } catch { /* Device storage may be unavailable. */ }
  window.dispatchEvent(new Event(pushPreferenceEvent));
}
function applicationKey(value: string) {
  const padding = "=".repeat((4 - value.length % 4) % 4);
  const bytes = atob((value + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bytes, char => char.charCodeAt(0));
}
type Item = { id: string; title: string; body: string; createdAt: string; readAt: string | null;entityId?:string|null;kind?:string;href?:string;action?:string;kitchenName?:string;planDays?:{when:string;meal:string;status:string;payment:string;due?:string}[] };
export function NotificationCenter({ full = false, settings = false, iconOnly = false, placement = "header", initialView = "latest", ordersOnly = false, fallbackOrdersHref = "/app", onNavigate }: { full?: boolean; settings?: boolean; iconOnly?:boolean; placement?:"header"|"dock"; initialView?:"new"|"latest"|"active"; ordersOnly?:boolean; fallbackOrdersHref?:string; onNavigate?:()=>void }) {
  const {t,language}=useUiLanguage();const panelId=useId();const root=useRef<HTMLDivElement>(null);const trigger=useRef<HTMLButtonElement>(null);
  const feedVersion=useRef(0),reading=useRef(new Set<string>());
  const [nextCursor,setNextCursor]=useState<string|null>(null);
  const olderInFlight=useRef(false);
  const [activeWork,setActiveWork]=useState<ActiveWork[]|null>(null);
  const [loadingOlder,setLoadingOlder]=useState(false);
  const [view,setView]=useState<"new"|"latest"|"active">(ordersOnly?"active":initialView);
  const [ordersHref,setOrdersHref]=useState(fallbackOrdersHref);
  const [items, setItems] = useState<Item[]>([]), [unread, setUnread] = useState(0), [open, setOpen] = useState(full);
  const sound=useNotificationSound();
  const observeSound=sound.observe;
  const [configured, setConfigured] = useState(false), [publicKey, setPublicKey] = useState("");
  const supported = useSyncExternalStore(subscribeSupport, pushSupported, () => false);
  const [loading, setLoading] = useState(true), [feedFailed, setFeedFailed] = useState(false);
  const [enabled, setEnabled] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  useEffect(()=>{
    if(full||!open)return;
    const outside=(e:Event)=>{if(e.target instanceof Node&&!root.current?.contains(e.target))setOpen(false);};
    const escape=(e:KeyboardEvent)=>{if(e.key==="Escape"){setOpen(false);trigger.current?.focus();}};
    document.addEventListener("pointerdown",outside);document.addEventListener("focusin",outside);document.addEventListener("keydown",escape);
    return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("focusin",outside);document.removeEventListener("keydown",escape);};
  },[full,open]);
  useEffect(() => {
    if(ordersOnly&&!open)return;
    let active = true;
    let inFlight=false;
    const load = async () => {
      if (!active || document.visibilityState !== "visible" || inFlight) return;
      inFlight=true;
      const version=++feedVersion.current;
      try { const r = await fetch("/api/notifications?"+new URLSearchParams(ordersOnly?{ordersOnly:"1"}:{view,...(!open?{summary:"1"}:{active:"1"})}), { cache: "no-store" }); if (!r.ok) throw new Error("Inbox unavailable."); if (r.ok) { const d = await r.json(); if (active&&version===feedVersion.current) { if(!ordersOnly){observeSound(d.items);setItems(d.items);setUnread(d.unread);}setFeedFailed(false); setNextCursor(d.nextCursor ?? null);if(d.activeWork!==undefined)setActiveWork(d.activeWork);setOrdersHref(d.ordersHref||fallbackOrdersHref); } } } catch { if (active&&version===feedVersion.current) setFeedFailed(true); } finally { inFlight=false; if (active) setLoading(false); }
    };
    void load();
    const receivePush = (event: MessageEvent) => {
      if (event.data?.type === "paustik-delivery-nearby" || event.data?.type === "paustik-notifications-changed") void load();
    };
    const worker = navigator.serviceWorker;
    worker?.addEventListener("message", receivePush);
    document.addEventListener("visibilitychange",load);
    window.addEventListener("paustik-notifications-changed",load);
    return () => {
      active=false;
      document.removeEventListener("visibilitychange",load);
      window.removeEventListener("paustik-notifications-changed",load);
      worker?.removeEventListener("message",receivePush);
    };
  }, [open,view,ordersOnly,observeSound,fallbackOrdersHref]);
  useEffect(() => {
    if (!iconOnly && !settings) return;
    let active = true;
    let checkingPush = false;
    let deferred = false;
    const checkPush = async () => {
      if (!active || checkingPush) return;
      if (document.visibilityState === "hidden") { deferred = true; return; }
      deferred = false;
      checkingPush = true;
      try {
        const response = await fetch("/api/push", { cache: "no-store" });
        if (!response.ok || !active) return;
        const config = await response.json();
        setConfigured(config.configured);
        setPublicKey(config.publicKey || "");
        if (!pushSupported()) return;
        const current = await navigator.serviceWorker.getRegistration();
        let sub = await current?.pushManager.getSubscription();
        if (sub) {
          const status = await fetch("/api/push", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "status", endpoint: sub.endpoint }),
          });
          if (status.ok && (await status.json()).enabled) {
            if (active) setEnabled(true);
            return;
          }
        }
        if (active) setEnabled(false);
        // Only the workspace notification trigger enrolls automatically, and only after the user has granted browser permission.
        if (!iconOnly || !active || !config.configured || !config.publicKey || Notification.permission !== "granted" || !automaticPushAllowed()) return;
        const reg = current?.active ? current : await navigator.serviceWorker.ready;
        if (!active || !automaticPushAllowed()) return;
        sub = sub ?? await reg.pushManager.getSubscription();
        sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: applicationKey(config.publicKey) });
        if (!active || !automaticPushAllowed()) return;
        const work = fetch("/api/push", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...subscriptionData(sub), action: "subscribe", automatic: true }),
        });
        inFlightAutomaticPush = work;
        const result = await work.finally(() => { if (inFlightAutomaticPush === work) inFlightAutomaticPush = null; });
        if (result.ok && (await result.json()).enabled && active) {
          setEnabled(true);
          window.dispatchEvent(new Event(pushPreferenceEvent));
        }
      } catch { /* The in-app inbox remains available. */ }
      finally { checkingPush = false; }
    };
    const resume = () => { if (deferred) void checkPush(); };
    document.addEventListener("visibilitychange",resume);
    void checkPush();
    window.addEventListener(pushPreferenceEvent, checkPush);
    return () => { active=false; document.removeEventListener("visibilitychange",resume); window.removeEventListener(pushPreferenceEvent,checkPush); };
  }, [iconOnly,settings]);
  async function loadOlder() {
    if (!nextCursor || olderInFlight.current) return;
    olderInFlight.current=true;
    setLoadingOlder(true);
    const version=feedVersion.current;
    try {
      const response=await fetch("/api/notifications?"+new URLSearchParams({view,before:nextCursor}),{cache:"no-store"});
      if(!response.ok)throw new Error();
      const data=await response.json();
      if(version!==feedVersion.current)return;
      setItems(current=>[...new Map([...current,...(data.items as Item[])].map(item=>[item.id,item])).values()]);
      setNextCursor(data.nextCursor ?? null);
      setFeedFailed(false);
    } catch {
      if(version===feedVersion.current)setFeedFailed(true);
    } finally {
      olderInFlight.current=false;
      setLoadingOlder(false);
    }
  }
  function changeView(next:"new"|"latest"|"active") {
    if(next===view)return;
    feedVersion.current++;
    setItems([]);
    setNextCursor(null);
    setFeedFailed(false);
    setLoading(true);
    setView(next);
  }
  async function manage(action: "enable" | "disable" | "test") {
    setBusy(true); setMessage("");
    try {
      if (!supported) throw new Error("Push is unavailable in this browser. On iPhone/iPad, install Paustik from Safari and open it from the Home Screen. Your inbox still works.");
      if (action === "disable") {
        try { localStorage.setItem(PUSH_OFF, "1"); } catch { /* Continue with server-side opt-out. */ }
        await inFlightAutomaticPush?.catch(() => {});
      }
      if (action === "enable") {
        if (!configured || !publicKey) throw new Error("Push activation is pending. Your inbox still works.");
        const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
        if (permission !== "granted") throw new Error("Notifications were not allowed. You can change this in your browser’s site settings.");
      }
      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      await navigator.serviceWorker.ready;
      let sub = await registration.pushManager.getSubscription();
      if (action === "enable") {
        if (!configured || !publicKey) throw new Error("Push activation is pending. Your inbox still works.");
        if (!sub) sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: applicationKey(publicKey) });
      }
      if (!sub) throw new Error("Enable this device first.");
      const r = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: action === "enable" ? "subscribe" : action === "disable" ? "unsubscribe" : "test", ...(action==="enable" ? subscriptionData(sub) : {endpoint:sub.endpoint}) }) });
      const d = await r.json(); if (!r.ok) { if (action === "enable" && r.status === 400) await sub.unsubscribe(); throw new Error(d.error || "Notification settings could not save."); }
      if (action === "disable") { savePushPreference(false); await sub.unsubscribe(); setEnabled(false); const shown = await registration.getNotifications(); shown.forEach(n => n.close()); }
      if (action === "enable") { setEnabled(true); savePushPreference(true); }
      setMessage(d.message || (action === "enable" ? "Notifications enabled for this device and sign-in session." : "Notifications disabled on this device."));
    } catch (e) { setMessage(e instanceof Error ? e.message : "Notification settings are unavailable."); } finally { setBusy(false); }
  }
  async function markRead(id?: string) {
    const key=id??"all";if(reading.current.has(key))return;reading.current.add(key);++feedVersion.current;
    try { const r = await fetch("/api/notifications", { method: "POST", keepalive:true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(id ? { id } : { all: true }) }); if (!r.ok) throw new Error();const data=await r.json();++feedVersion.current;setItems(current => current.map(item => !id || item.id === id ? { ...item, readAt: new Date().toISOString() } : item)); if(Number.isSafeInteger(data.unread)&&data.unread>=0)setUnread(data.unread);window.dispatchEvent(new Event("paustik-notifications-changed")); } catch { setMessage("Could not mark notifications as read. Try again."); }finally{reading.current.delete(key);}
  }
  function destination(item:Item){
    if(item.kind==="PAYMENT"&&item.title==="Payment deadline approaching"&&ordersHref.startsWith("/customer/"))return "/customer/cart";
    if(item.kind==="ORDER"&&["Kitchen accepted","Kitchen declined"].includes(item.title)&&ordersHref.startsWith("/customer/"))return "/customer/cart#meal-review";
    if(item.kind==="ORDER"&&item.title==="Meal request"&&ordersHref.startsWith("/mother/"))return "/mother/dashboard#meal-review";
    if(item.href)return item.href;
    if(/scoofoo|school pickup|SF-/i.test(item.title+" "+item.body))return ordersHref.startsWith("/delivery/")?"/delivery/dashboard#school-deliveries":"/school-tiffins";
    if(/ASAP/i.test(item.title))return ordersHref.startsWith("/delivery/")?"/delivery/dashboard#asap-deliveries":"/asap";
    if(/product (request|checkout)|\bPP-/i.test(item.title+" "+item.body)&&ordersHref.startsWith("/customer/"))return "/customer/purchases";
    if(item.kind==="ACCOUNT")return "/account/settings";
    if(item.kind==="OFFER_CAMPAIGN")return "/customer/dashboard";
    if(ordersHref.startsWith("/delivery/")&&item.kind==="DELIVERY"&&item.entityId)return "/delivery/dashboard?offer="+encodeURIComponent(item.entityId)+"#delivery-jobs";
    return ordersHref;
  }
  const feed=view==="new"?items.filter(item=>!item.readAt):items;
  const shown=full||view==="new"?feed:recentNotificationOrders(feed);
  const canMarkAll=unread>0||items.some(item=>!item.readAt);
  if(onNavigate)return <Link href="/account/settings#notifications" onClick={onNavigate}><AppIcon name="bell"/><UiText text="Notifications"/>{unread>0&&<b> · {unread}</b>}</Link>;
  return <div ref={root} className={"notification-center " + (full ? "notification-full" : ordersOnly?"notification-orders-shortcut":iconOnly?(placement==="dock"?"notification-dock":"notification-header"):"")}>
    {!full && <button ref={trigger} type="button" className={ordersOnly?"customer-orders-shortcut":iconOnly?"app-notification-link":"notification-bell"} aria-label={ordersOnly?t("Open active orders"):t("Notifications")+(unread?` · ${unread}`:"")} aria-controls={panelId} aria-expanded={open} onClick={() => {if(ordersOnly&&!open){setActiveWork(null);setLoading(true);setFeedFailed(false);}setOpen(current=>!current);}}><AppIcon name={ordersOnly?"orders":"bell"}/>{ordersOnly?<span><UiText text="Orders"/></span>:iconOnly&&placement==="dock"?<span className="footer-nav-label">{language==="hi"?"सूचना":language==="or"?"ସୂଚନା":"Alerts"}</span>:!iconOnly&&<UiText text="Notifications"/>}{!ordersOnly&&unread > 0 && <b className={iconOnly?"app-notification-badge":undefined}>{unread > 99 ? "99+" : unread}</b>}</button>}
    {open && <section id={panelId} className={"notification-panel updates-panel"+(ordersOnly?" orders-only-panel":"")} aria-label={t(ordersOnly?"Active orders":"Notifications")} onClick={e=>{if(!full&&e.target instanceof Element&&e.target.closest("a"))setOpen(false);}}>
      <div className="notification-panel-head">
        <strong>{ordersOnly?<UiText text="Active orders"/>:unread>0 ? <UiText text="{count} unread" values={{count:unread}}/> : <UiText text="Your updates"/>}</strong>
        <div className="notification-head-actions">
          <button type="button" className="notification-mark-all" onClick={()=>window.dispatchEvent(new Event("paustik-notifications-changed"))}><UiText text="Refresh"/></button>
          {!ordersOnly&&<button type="button" className="notification-mark-all" disabled={!canMarkAll} onClick={()=>void markRead()}><UiText text="Mark all as read"/></button>}
          {!full&&<button type="button" className="notification-close notification-dismiss" aria-label={t(ordersOnly?"Close":"Close notifications")} onClick={()=>{setOpen(false);trigger.current?.focus();}}>×</button>}
        </div>
      </div>
      {!ordersOnly&&<div className="notification-sound-controls">
        <button type="button" aria-pressed={sound.status==="on"} onClick={()=>void sound.toggle()}><AppIcon name="bell"/><UiText text={sound.status==="on"?"Mute delivery sound":"Enable sound"}/></button>
        {sound.status==="muted"&&<small role="status"><UiText text="Muted until the next new order or delivery update."/></small>}
        {sound.status==="unavailable"&&<small role="status"><UiText text="Sound could not start. Check your browser audio settings."/></small>}
      </div>}
      {settings&&!ordersOnly&&<div className="notification-settings"><strong><UiText text={enabled ? "Device push is on" : "Stay updated"}/></strong><p><UiText text={"Order, kitchen, payment and delivery status updates. Tap a device alert to open its details; personal details stay private."}/></p><button type="button" disabled={busy || (!enabled && !configured)} onClick={() => void manage(enabled ? "disable" : "enable")}><UiText text={busy ? "Updating…" : enabled ? "Turn off device push" : "Enable device push"}/></button>{enabled && <button type="button" disabled={busy} onClick={() => void manage("test")}><UiText text={"Send test notification"}/></button>}{!configured && <small><UiText text={"Push activation is pending. In-app updates are available now."}/></small>}{!supported && <small><UiText text={"Use a browser with Web Push support. On iPhone/iPad, open the installed Home Screen app."}/></small>}</div>}
      {message && <p className="notification-message" role="status"><UiText text={message}/></p>}
      {!ordersOnly&&view!=="active"&&activeWork?.filter(order=>order.paymentDuePaise||order.handoverCode||order.pickupAvailable).map(order=><div key={order.id} className="notification-entry-copy"><strong>{order.title}</strong><ActiveWorkPayment order={order}/></div>)}
      {!ordersOnly&&<NotificationFeedTabs showActive={false} compact={!full} view={view} newCount={unread} onViewChange={changeView}/>}
      {view==="active" ? (loading ? <p className="notification-empty" role="status"><UiText text="Checking orders…"/></p>
        : activeWork!==null ? <NotificationActiveWork orders={activeWork} href={ordersHref} showFooter={!ordersOnly} onOpen={(event,order)=>{
          if((order.action==="VIEW_OFFER"||order.action==="VIEW_SCHEDULE")&&window.location.pathname==="/delivery/dashboard"){
            event.preventDefault();window.dispatchEvent(new CustomEvent("paustik-open-delivery-offer",{detail:order.id}));
          }
          if(!full)setOpen(false);
        }}/> : !feedFailed && <div className="notification-empty" role="status"><UiText text={ordersOnly?"Orders could not load.":"Updates could not load."}/> <button type="button" className="plain-button"
          onClick={()=>window.dispatchEvent(new Event("paustik-notifications-changed"))}><UiText text="Retry"/></button></div>
      ) : <ul>{shown.map(item => item.planDays?.length ? <li key={item.id} className={item.readAt?"is-read":"is-unread"}>
        <details className="weekly-notice" onToggle={e=>{if(e.currentTarget.open&&!item.readAt)void markRead(item.id);}}>
          <summary><strong><UiText text={item.title}/></strong><span className="weekly-notice-action"> · <UiText text="View details"/></span></summary>
          <Link href={destination(item)}><UiText text="My orders"/> →</Link>
          <p><UiText text={item.body}/></p>
          {item.planDays.map(day=><p key={day.when}><strong><UiDate value={day.when}/> IST</strong><br/>{day.meal}<br/>
            <UiText text={day.status.replaceAll("_"," ")}/> · <UiText text={day.payment}/>
            {day.due&&<><br/><UiText text="Pay by"/> <UiDate value={day.due}/> IST</>}</p>)}
        </details>
      </li> : <li key={item.id} className={item.readAt ? "is-read" : "is-unread"}><Link className="notification-open-item" prefetch={false} href={destination(item)} onClick={event=>{
    if(!item.readAt)void markRead(item.id);
    if(item.action==="VIEW_DELIVERY"&&window.location.pathname==="/delivery/dashboard"){
      event.preventDefault();const id=new URL(destination(item),window.location.origin).searchParams.get("delivery");window.dispatchEvent(new CustomEvent("paustik-open-assigned-delivery",{detail:id}));
    }else if(ordersHref.startsWith("/delivery/")&&item.kind==="DELIVERY"&&item.entityId&&destination(item).includes("?offer=")&&window.location.pathname==="/delivery/dashboard"){
      event.preventDefault();
      window.dispatchEvent(new CustomEvent("paustik-open-delivery-offer",{detail:item.entityId}));
    }
    if(!full)setOpen(false);
  }}><span className="pk-notice-kind" aria-hidden="true"><AppIcon name={item.kind==="PAYMENT"||item.kind==="PAYOUT"?"pay":item.kind==="DELIVERY"?"route":item.kind==="ORDER"?"orders":"bell"}/></span><span className="notification-entry-copy"><NoticeText item={item} customer={ordersHref.startsWith("/customer/")}/><time dateTime={item.createdAt}><UiDate value={item.createdAt}/> <UiText text="IST"/></time></span><span className="notification-details"><UiText text={item.kind==="DELIVERY"&&ordersHref.startsWith("/customer/")&&activeWork?.some(order=>order.id===item.entityId&&["PICKED_UP","OUT_FOR_DELIVERY"].includes(order.status))?"Track delivery":item.kind==="PAYMENT"?"View payment":item.kind==="ORDER"?"View order":"See details"}/> <span aria-hidden="true">›</span></span></Link></li>)}</ul>}
      {feedFailed&&<div className="notification-empty" role="status"><UiText text={ordersOnly?"Orders could not load.":"Updates could not load."}/> <button className="plain-button" type="button" onClick={()=>window.dispatchEvent(new Event("paustik-notifications-changed"))}><UiText text="Retry"/></button></div>}
      {view!=="active"&&!shown.length&&!feedFailed&&<p className="notification-empty"><UiText text={loading?"Loading your updates…":view==="new"?"You’re all caught up.":"No updates yet."}/></p>}
      {ordersOnly?<footer className="notification-feed-footer"><WorkspaceOrdersLink href={fallbackOrdersHref}/></footer>:full ? view!=="active"&&nextCursor&&<footer className="notification-feed-footer">
        <button type="button" className="plain-button" onClick={()=>void loadOlder()} disabled={loadingOlder}><UiText text={loadingOlder?"Loading your updates…":"Show older updates"}/></button>
      </footer> : <footer className="notification-feed-footer"><Link href={view==="latest"?"/notifications":"/notifications?view="+view}><UiText text="Explore notifications"/> →</Link></footer>}
    </section>}
  </div>;
}

function NoticeText({item,customer}:{item:Item;customer:boolean}){
 const greet=useOrderGreeting();
 const {t}=useUiLanguage();
 if(item.kind==="AREA_AVAILABLE")return <><strong><UiText text="Paustik is in your area"/></strong><p><UiText text="A kitchen is accepting orders in postal PIN {postcode}." values={{postcode:item.body.match(/\b[1-9]\d{5}\b/)?.[0] ?? ""}}/></p></>;
 if(customer&&item.kitchenName){
   const reserved=item.title==="Weekly meal reserved"&&/\d+ serving\(s\) of (.+)$/i.exec(item.body);
   return <><strong><UiText text="Your order from {kitchen}" values={{kitchen:item.kitchenName}}/></strong>
     <p>{reserved ? <UiText text="Reserved · {meal}" values={{meal:t(reserved[1])}}/> : <UiText text={item.title}/>}</p></>;
 }
 const reserved=item.title==="Weekly meal reserved"&&/^PS-[A-Z0-9-]+\s*·\s*\d+ serving\(s\) of (.+)$/i.exec(item.body);
 if(reserved)return <strong><UiText text="Your meal, {meal}, has been reserved." values={{meal:t(reserved[1])}}/></strong>;
 const kitchenStatus=customer && /^Order (confirmed|preparing|ready for pickup|cancelled)$/i.exec(item.title);
 if(kitchenStatus && item.body.startsWith("Your kitchen updated order ")) {
   return <strong>{greet(kitchenStatus[1].toUpperCase().replaceAll(" ","_"))}</strong>;
 }
 return <><strong><UiText text={item.title}/></strong>{item.body&&item.body!==item.title&&<p><UiText text={item.body}/></p>}</>;
}
