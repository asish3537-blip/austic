"use client";

import {useEffect,useRef} from "react";
import {useUiLanguage} from "@/components/ui-language";

const downloadedKey="paustik-app-download-started";
const delay=15_000;
export function AppDownloadPrompt(){
 const dialog=useRef<HTMLDialogElement>(null);
 const {language}=useUiLanguage();
 const copy=language==="hi"?{title:"पौष्टिक, अब आपके फोन पर",body:"घर के खाने से लेकर आपके अगले ऑर्डर तक — ऐप में सब एक जगह।",download:"Android ऐप डाउनलोड करें",close:"अभी बंद करें",note:"परीक्षण संस्करण · केवल टेस्ट भुगतान"}:language==="or"?{title:"ପୌଷ୍ଟିକ୍, ଏବେ ଆପଣଙ୍କ ଫୋନ୍‌ରେ",body:"ଘର ରନ୍ଧା ଖାଦ୍ୟରୁ ଆପଣଙ୍କ ପରବର୍ତ୍ତୀ ଅର୍ଡର୍ ପର୍ଯ୍ୟନ୍ତ — ସବୁ ଗୋଟିଏ ଆପ୍‌ରେ।",download:"Android ଆପ୍ ଡାଉନଲୋଡ୍ କରନ୍ତୁ",close:"ଏବେ ବନ୍ଦ କରନ୍ତୁ",note:"ପରୀକ୍ଷଣ ସଂସ୍କରଣ · କେବଳ ଟେଷ୍ଟ ପେମେଣ୍ଟ"}:{title:"A little closer to home.",body:"Homemade meals and your next order, together in the Paustik app.",download:"Download Android app",close:"Dismiss app download",note:"Testing build · Test payments only"};
 useEffect(()=>{
  const element=dialog.current;
  if(!element)return;
  let stopped=false;
  let timer:ReturnType<typeof setTimeout>;
  const installed=()=>window.matchMedia("(display-mode: standalone)").matches||(navigator as Navigator&{standalone?:boolean}).standalone===true;
  const recorded=()=>{try{return localStorage.getItem(downloadedKey)==="1";}catch{return false;}};
  const stop=()=>{stopped=true;clearTimeout(timer);element.close();};
  const remember=()=>{try{localStorage.setItem(downloadedKey,"1");}catch{}stop();};
  const schedule=()=>{if(!stopped)timer=setTimeout(show,delay);};
  const show=()=>{
   if(stopped||recorded()||installed()){stop();return;}
   const excluded=/\/(checkout|payment|install|sign-in|signin|login|auth|admin|mother|courier|scoofoo)(\/|$)/i.test(location.pathname);
   if(document.visibilityState!=="visible"||excluded||document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')){schedule();return;}
   element.showModal();
  };
  const onClick=(event:MouseEvent)=>{
   const anchor=event.target instanceof Element?event.target.closest("a"):null;
   if(anchor&&anchor.origin===location.origin&&/\.apk$/i.test(anchor.pathname))remember();
  };
  const onStorage=(event:StorageEvent)=>{if(event.key===downloadedKey&&event.newValue==="1")stop();};
  element.addEventListener("close",schedule);
  document.addEventListener("click",onClick,true);
  window.addEventListener("appinstalled",remember);
  window.addEventListener("storage",onStorage);
  if(recorded()||installed())stop();else schedule();
  return()=>{stopped=true;clearTimeout(timer);element.removeEventListener("close",schedule);element.close();document.removeEventListener("click",onClick,true);window.removeEventListener("appinstalled",remember);window.removeEventListener("storage",onStorage);};
 },[]);
 return <dialog ref={dialog} className="app-download-prompt" aria-labelledby="app-download-title" aria-describedby="app-download-description">
  <button className="app-download-close" type="button" aria-label={copy.close} onClick={()=>dialog.current?.close()}>×</button>
  <div className="app-download-phone" aria-hidden="true"><div className="app-download-phone-screen"><span className="app-download-phone-name">Paustik</span><div className="app-download-phone-food"/><span>Made with care.</span><span>Delivered with love.</span></div></div>
  <div className="app-download-copy"><h2 id="app-download-title">{copy.title}</h2><p id="app-download-description">{copy.body}</p><a className="app-download-link" href="/downloads/Paustik-2.0.0-test3.apk" download>{copy.download}<span aria-hidden="true">↓</span></a><small>{copy.note}</small></div>
 </dialog>;
}
