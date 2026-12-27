"use client";
import {isPaustikAndroidReferrer} from "@/lib/app-display-mode";
import { androidDownload, androidTestVersion } from "@/lib/android-download";


import {PwaInstallButton} from "@/components/pwa-runtime";
import {useEffect,useRef} from "react";
import {UiText,useUiLanguage} from "@/components/ui-language";

const nextReminderKey = "paustik-install-reminder-next";
const sessionReminderKey = "paustik-install-reminders-shown";
const sessionReminderLimit = 2;
const firstDelay = 15_000;
const reminderDelay = 15 * 60_000;
const installedKey = "paustik-install-detected";

type InstallNavigator = Navigator & {
  standalone?: boolean;
  getInstalledRelatedApps?: () => Promise<Array<{ platform: string; id?: string }>>;
};

export function AppDownloadPrompt(){
 const dialog=useRef<HTMLDialogElement>(null);
 const shownInSession=useRef(0);
 const {language}=useUiLanguage();
 const copy=language==="hi"?{title:"पौष्टिक, अब आपके फोन पर",body:"घर के खाने से लेकर आपके अगले ऑर्डर तक — ऐप में सब एक जगह।",close:"अभी बंद करें",note:"ऐप का अनुभव लें"}:language==="or"?{title:"ପୌଷ୍ଟିକ୍, ଏବେ ଆପଣଙ୍କ ଫୋନ୍‌ରେ",body:"ଘର ରନ୍ଧା ଖାଦ୍ୟରୁ ଆପଣଙ୍କ ପରବର୍ତ୍ତୀ ଅର୍ଡର୍ ପର୍ଯ୍ୟନ୍ତ — ସବୁ ଗୋଟିଏ ଆପ୍‌ରେ।",close:"ଏବେ ବନ୍ଦ କରନ୍ତୁ",note:"ଆପ୍‌ର ଅନୁଭବ ନିଅନ୍ତୁ"}:{title:"A little closer to home.",body:"Homemade meals and your next order, together in the Paustik app.",close:"Dismiss app download",note:"Experience the app"};
 useEffect(() => {
  const currentDialog = dialog.current;
  if (!currentDialog) return;
  const element: HTMLDialogElement = currentDialog;
  const installNavigator = navigator as InstallNavigator;
  const standalone = window.matchMedia("(display-mode: standalone), (display-mode: fullscreen)");
  let disposed = false;
  let installedInThisTab = false;
  let earliest = Date.now() + firstDelay;
  let timer: ReturnType<typeof setTimeout>;

  function remindersShown() {
   try {
    return Math.max(shownInSession.current, Number(sessionStorage.getItem(sessionReminderKey)) || 0);
   } catch {
    return shownInSession.current;
   }
  }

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
   if (!disposed && !installedInThisTab && remindersShown() < sessionReminderLimit) timer = setTimeout(() => void show(), wait);
  }

  async function show() {
   if (disposed || element.open || remindersShown() >= sessionReminderLimit) return;
   const remaining = dueAt() - Date.now();
   if (remaining > 0) { schedule(remaining); return; }
   const excluded = /\/(pilot\/week|checkout|payment|install|sign-in|sign-up|signin|login|auth|admin|mother|delivery|courier|scoofoo|asap)(\/|$)/i.test(location.pathname);
   if (document.hidden || excluded || document.querySelector('.mobile-nav[open], dialog[open], [role="dialog"][aria-modal="true"]')) {
    schedule(firstDelay);
    return;
   }
   if (standalone.matches || installNavigator.standalone || isPaustikAndroidReferrer(document.referrer)) { onInstalled(); return; }
   let installed = installedInThisTab;
   try {
    installed ||= localStorage.getItem(installedKey) === "1";
    const apps = await installNavigator.getInstalledRelatedApps?.();
    if (apps) installed ||= apps.some(app => app.platform === "webapp" || ["in.paustik.mobile.web", "in.paustik.mobile.website", "in.paustik.mobile"].includes(app.id ?? ""));
   } catch {}
   if (disposed || element.open || remindersShown() >= sessionReminderLimit) return;
   if (installed) { onInstalled(); return; }
   if (document.hidden || dueAt() > Date.now()) { schedule(firstDelay); return; }
   if (document.querySelector('.mobile-nav[open], dialog[open], [role="dialog"][aria-modal="true"]')) { schedule(firstDelay); return; }
   element.showModal();
   shownInSession.current = remindersShown() + 1;
   try { sessionStorage.setItem(sessionReminderKey, String(shownInSession.current)); } catch {}
   postpone();
  }

  function onClose() {
   postpone();
   schedule();
  }

  function onInstalled() {
   installedInThisTab = true;
   try { localStorage.setItem(installedKey, "1"); } catch {}
   if (element.open) element.close();
   clearTimeout(timer);
  }

  function onStorage(event: StorageEvent) {
   if (event.key === installedKey && event.newValue === "1") onInstalled();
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
  <button className="app-download-close notification-dismiss" type="button" aria-label={copy.close} onClick={()=>dialog.current?.close()}>×</button>
  <div className="app-download-phone" aria-hidden="true"><div className="app-download-phone-screen"><span className="app-download-phone-name">Paustik</span><div className="app-download-phone-food"/><span>Made with care.</span><span>Delivered with love.</span></div></div>
  <div className="app-download-copy"><h2 id="app-download-prompt-title">{copy.title}</h2><p id="app-download-description">{copy.body}</p><PwaInstallButton/><a className="app-download-link" href={androidDownload} download><UiText text="Download official Android app"/> <span aria-hidden="true">↓</span></a><small><UiText text="Separate installation"/></small><small><a className="app-download-link" href="/install#android-test-download"><UiText text="View {version} Test APK" values={{version:androidTestVersion}}/> <span aria-hidden="true">→</span></a></small></div>
 </dialog>;
}
