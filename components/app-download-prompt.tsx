"use client";

import {PwaInstallButton} from "@/components/pwa-runtime";
import {useEffect,useRef} from "react";
import {UiText,useUiLanguage} from "@/components/ui-language";

const nextReminderKey = "paustik-install-reminder-next";
const firstDelay = 15_000;
const reminderDelay = 5 * 60_000;

type InstallNavigator = Navigator & {
  standalone?: boolean;
  getInstalledRelatedApps?: () => Promise<Array<{ platform: string; id?: string }>>;
};

export function AppDownloadPrompt(){
 const dialog=useRef<HTMLDialogElement>(null);
 const {language}=useUiLanguage();
 const copy=language==="hi"?{title:"पौष्टिक, अब आपके फोन पर",body:"घर के खाने से लेकर आपके अगले ऑर्डर तक — ऐप में सब एक जगह।",close:"अभी बंद करें",note:"ऐप का अनुभव लें"}:language==="or"?{title:"ପୌଷ୍ଟିକ୍, ଏବେ ଆପଣଙ୍କ ଫୋନ୍‌ରେ",body:"ଘର ରନ୍ଧା ଖାଦ୍ୟରୁ ଆପଣଙ୍କ ପରବର୍ତ୍ତୀ ଅର୍ଡର୍ ପର୍ଯ୍ୟନ୍ତ — ସବୁ ଗୋଟିଏ ଆପ୍‌ରେ।",close:"ଏବେ ବନ୍ଦ କରନ୍ତୁ",note:"ଆପ୍‌ର ଅନୁଭବ ନିଅନ୍ତୁ"}:{title:"A little closer to home.",body:"Homemade meals and your next order, together in the Paustik app.",close:"Dismiss app download",note:"Experience the app"};
 useEffect(() => {
  const currentDialog = dialog.current;
  if (!currentDialog) return;
  const element: HTMLDialogElement = currentDialog;
  const installNavigator = navigator as InstallNavigator;
  const standalone = window.matchMedia("(display-mode: standalone)");
  let disposed = false;
  let installedInThisTab = false;
  let earliest = Date.now() + firstDelay;
  let timer: ReturnType<typeof setTimeout>;

  function dueAt() {
   try {
    return Math.max(earliest, Number(localStorage.getItem(nextReminderKey)) || 0);
   } catch {
    return earliest;
   }
  }

  function postpone() {
   earliest = Date.now() + reminderDelay;
   try { localStorage.setItem(nextReminderKey, String(earliest)); } catch {}
  }

  function schedule(wait = Math.max(0, dueAt() - Date.now())) {
   clearTimeout(timer);
   if (!disposed) timer = setTimeout(() => void show(), wait);
  }

  async function show() {
   if (disposed || element.open) return;
   const remaining = dueAt() - Date.now();
   if (remaining > 0) { schedule(remaining); return; }
   const excluded = /\/(pilot\/week|checkout|payment|install|sign-in|sign-up|signin|login|auth|admin|mother|delivery|courier|scoofoo|asap)(\/|$)/i.test(location.pathname);
   if (document.hidden || excluded || document.querySelector('.mobile-nav[open], dialog[open], [role="dialog"][aria-modal="true"]')) {
    schedule(firstDelay);
    return;
   }
   if (standalone.matches || installNavigator.standalone) { schedule(reminderDelay); return; }
   let installed = installedInThisTab;
   try {
    const apps = await installNavigator.getInstalledRelatedApps?.();
    if (apps) installed = apps.some(app => app.platform === "webapp" || app.id === "in.paustik.mobile.web");
   } catch {}
   if (disposed || element.open) return;
   if (installed || document.hidden || dueAt() > Date.now()) { schedule(installed ? reminderDelay : firstDelay); return; }
   if (document.querySelector('.mobile-nav[open], dialog[open], [role="dialog"][aria-modal="true"]')) { schedule(firstDelay); return; }
   postpone();
   element.showModal();
  }

  function onClose() {
   postpone();
   schedule();
  }

  function onInstalled() {
   installedInThisTab = true;
   if (element.open) element.close();
   schedule(reminderDelay);
  }

  function onStorage(event: StorageEvent) {
   if (event.key === nextReminderKey && !element.open) schedule();
  }

  element.addEventListener("close", onClose);
  window.addEventListener("appinstalled", onInstalled);
  window.addEventListener("storage", onStorage);
  schedule();
  return () => {
   disposed = true;
   clearTimeout(timer);
   element.removeEventListener("close", onClose);
   if (element.open) element.close();
   window.removeEventListener("appinstalled", onInstalled);
   window.removeEventListener("storage", onStorage);
  };
 }, []);
 return <dialog ref={dialog} className="app-download-prompt" aria-labelledby="app-download-prompt-title" aria-describedby="app-download-description">
  <button className="app-download-close" type="button" aria-label={copy.close} onClick={()=>dialog.current?.close()}>×</button>
  <div className="app-download-phone" aria-hidden="true"><div className="app-download-phone-screen"><span className="app-download-phone-name">Paustik</span><div className="app-download-phone-food"/><span>Made with care.</span><span>Delivered with love.</span></div></div>
  <div className="app-download-copy"><h2 id="app-download-prompt-title">{copy.title}</h2><p id="app-download-description">{copy.body}</p><PwaInstallButton/><a className="app-download-link" href="/downloads/Paustik-2.0.5-Android.apk" download><UiText text="Download Paustik for Android"/> <span aria-hidden="true">↓</span></a><small>{copy.note}</small></div>
 </dialog>;
}
