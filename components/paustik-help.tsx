"use client";
import Image from "next/image";
import {KitchenGuide} from "./kitchen-guide";
import {UiText,useUiLanguage} from "@/components/ui-language";
import {useEffect,useRef,useState,useSyncExternalStore,type FormEvent} from "react";
import {recognitionConstructor,startVoiceCapture} from "@/lib/browser-voice";
import { canRecordHelpVoice, recordHelpVoice } from "@/lib/help-voice-recorder";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {isInternalHelpLink} from "@/lib/assistant-actions";
type HelpLink={label:string;href:string};
type Message={role:"user"|"assistant";content:string;actions?:HelpLink[]; availabilityAlert?:boolean};
function internalLinks(value: unknown): HelpLink[] {
 return Array.isArray(value) ? value.filter((link): link is HelpLink => typeof link?.label==="string" && isInternalHelpLink(link.href)).slice(0,8) : [];
}
const starter:Message={role:"assistant",content:"Ask me how to download Paustik, set up delivery, or find your orders. You can type or use the microphone."};
const subscribe=()=>()=>{};
const voiceSupported=()=>Boolean(recognitionConstructor(window))&&window.isSecureContext;
const reviewTranscript = "I heard you. Review the words below, then press Send.";
export function PaustikHelp({footer=false}:{footer?:boolean}={}){
 const {language,t}=useUiLanguage();
 const router=useRouter();
 const [navigationMode,setNavigationMode]=useState(false);
 const [availabilityState,setAvailabilityState]=useState<"idle"|"saving"|"saved"|"cancelling">("idle");
 const [availabilityNote,setAvailabilityNote]=useState("");
 const voiceTrigger=useRef<HTMLButtonElement>(null);
 const [aiReady,setAiReady]=useState(false);
 const latest=useRef<HTMLDivElement>(null),capture=useRef<(()=>void)|null>(null),request=useRef<AbortController|null>(null);
 const [links,setLinks]=useState<HelpLink[]>([]),[open,setOpen]=useState(false),[messages,setMessages]=useState<Message[]>([starter]),[draft,setDraft]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [listening,setListening]=useState(false),[speaking,setSpeaking]=useState(false),[voiceNote,setVoiceNote]=useState("");
 const [recordingPhase,setRecordingPhase]=useState<"opening"|"recording"|"transcribing"|null>(null);
 const recording=useRef<ReturnType<typeof recordHelpVoice>|null>(null);
 const canTalk=useSyncExternalStore(subscribe,voiceSupported,()=>false);
 const canRecord=useSyncExternalStore(subscribe,canRecordHelpVoice,()=>false)&&aiReady;
 function stopVoice(){capture.current?.();capture.current=null;recording.current?.cancel();recording.current=null;window.speechSynthesis?.cancel();setSpeaking(false);setVoiceNote("");}
 function close(){stopVoice();request.current?.abort();request.current=null;setBusy(false);setNavigationMode(false);setOpen(false);}
 useEffect(()=>{
  const show=()=>setOpen(true);
  const showVoice=()=>{setNavigationMode(true);setOpen(true);};
  window.addEventListener("paustik-open-help",show);
  window.addEventListener("paustik-open-voice-help",showVoice);
  return()=>{
   window.removeEventListener("paustik-open-help",show);
   window.removeEventListener("paustik-open-voice-help",showVoice);
  };
 },[]);
 useEffect(()=>{if(open&&navigationMode)voiceTrigger.current?.focus();},[open,navigationMode]);
 useEffect(()=>{const box=latest.current?.parentElement;if(box)box.scrollTop=box.scrollHeight;},[open,messages,busy,error]);
 useEffect(()=>{
  if(!open)return;const controller=new AbortController();
  fetch("/api/assistant",{cache:"no-store",signal:controller.signal}).then(r=>r.ok?r.json():null).then(d=>{if(d){setLinks(internalLinks(d.links));setAiReady(d.mode==="ai");}}).catch(()=>{});
  const hidden=()=>{if(document.visibilityState!=="visible"){capture.current?.();capture.current=null;recording.current?.cancel();recording.current=null;window.speechSynthesis?.cancel();setSpeaking(false);}};
  document.addEventListener("visibilitychange",hidden);
  return()=>{controller.abort();capture.current?.();capture.current=null;recording.current?.cancel();recording.current=null;request.current?.abort();window.speechSynthesis?.cancel();document.removeEventListener("visibilitychange",hidden);};
 },[open]);
 useEffect(()=>{const clear=()=>{capture.current?.();capture.current=null;recording.current?.cancel();recording.current=null;request.current?.abort();window.speechSynthesis?.cancel();setAiReady(false);setAvailabilityState("idle");setAvailabilityNote("");setMessages([starter]);setLinks([]);setDraft("");setNavigationMode(false);setOpen(false);setSpeaking(false);setBusy(false);};window.addEventListener("paustik-auth-changed",clear);return()=>window.removeEventListener("paustik-auth-changed",clear);},[]);
 function talk(){
  if (recording.current) {
   recording.current.finish();
   return;
  }
  if (canRecord) {
   window.speechSynthesis?.cancel();
   setSpeaking(false);
   setRecordingPhase("opening");
   setVoiceNote("Waiting for microphone access…");
   recording.current = recordHelpVoice({
    phase: phase => {
     setRecordingPhase(phase);
     setVoiceNote(phase === "recording" ? "Recording… tap stop to transcribe." : "Transcribing your question…");
    },
    transcript: text => {
     setDraft(text);
     setVoiceNote(reviewTranscript);
    },
    error: setVoiceNote,
    ended: () => {
     recording.current = null;
     setRecordingPhase(null);
    },
   });
   return;
  }
  if(listening){capture.current?.();capture.current=null;return;}
  const ctor=recognitionConstructor(window);if(!ctor||!window.isSecureContext){setVoiceNote("Voice input is not available in this browser. Type below, or try a supported browser such as Chrome.");return;}
  window.speechSynthesis?.cancel();setSpeaking(false);setVoiceNote(t("Listening… tap Stop listening to finish."));setListening(true);
  capture.current=startVoiceCapture(ctor,{text:value=>{setDraft(value);setVoiceNote(reviewTranscript);},error:setVoiceNote,ended:()=>{setListening(false);setVoiceNote(current=>current===t("Listening… tap Stop listening to finish.")?"Microphone off. Type your question or tap Talk to try again.":current);}},20000,language==="or"?"or-IN":language==="hi"?"hi-IN":"en-IN");
 }
 function readAloud(){
  if(!("speechSynthesis" in window)){setVoiceNote("Read aloud is unavailable on this device. Text help still works.");return;}
  if(speaking){window.speechSynthesis.cancel();setSpeaking(false);return;}capture.current?.();capture.current=null;recording.current?.cancel();recording.current=null;
  const text=t(messages.filter(m=>m.role==="assistant").at(-1)?.content||"");if(!text)return;
  const voices=window.speechSynthesis.getVoices(),voice=voices.find(v=>v.localService&&v.lang.startsWith(language))??voices.find(v=>v.lang.startsWith(language));
  if(language!=="en"&&!voice){setVoiceNote(t("This device has no voice for the selected language. You can read the reply or change language."));return;}
  const utterance=new SpeechSynthesisUtterance(text);utterance.lang=voice?.lang??(language==="hi"?"hi-IN":language==="or"?"or-IN":"en-IN");if(voice)utterance.voice=voice;
  utterance.onend=()=>{setSpeaking(false);setVoiceNote("Finished reading.");};utterance.onerror=e=>{setSpeaking(false);if(!["canceled","interrupted"].includes(e.error))setVoiceNote("The browser could not read this answer. You can read the text above.");};
  window.speechSynthesis.cancel();window.speechSynthesis.speak(utterance);setSpeaking(true);setVoiceNote("Reading the latest reply. Tap the speaker to stop.");
 }
 async function send(event?:FormEvent<HTMLFormElement>,suggested?:string){
  event?.preventDefault();const content=(suggested??draft).trim();if(!content||busy||listening||recordingPhase)return;
  stopVoice();const next:Message[]=[...messages,{role:"user",content}];setMessages(next);setDraft("");setBusy(true);setError("");const controller=new AbortController();request.current=controller;
  if(/\brefunds?\b|रिफंड|रिफ़ंड|ରିଫଣ୍ଡ/i.test(content)){
    const actions=[{label:t("View orders"),href:"/customer/orders"}];
    const answer=language==="hi"?"ऑर्डर खोलें। पात्र रद्दीकरण पर मूल खाते या Paustik Pay में रिफंड चुनें। पुष्टि से पहले शुल्क देखें। वॉलेट का पैसा सिर्फ अगले ऑर्डर में उपयोग करें।":language==="or"?"ଅର୍ଡର ଖୋଲନ୍ତୁ। ଯୋଗ୍ୟ ହେଲେ ମୂଳ ଖାତା କିମ୍ବା Paustik Pay ବାଛନ୍ତୁ। ନିଶ୍ଚିତ କରିବା ପୂର୍ବରୁ ଶୁଳ୍କ ଦେଖନ୍ତୁ।":"Open Orders to check your refund status. For an eligible cancellation, choose Refund to source or Refund to wallet when offered. Check the fee and amount before confirming. Wallet spend returns to Paustik Pay for future orders. Refunds already submitted cannot be redirected here.";
    setMessages([...next,{role:"assistant",content:answer,actions}]);setLinks(actions);setBusy(false);request.current=null;return;
   }
   try{const response=await fetch("/api/assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:next.slice(-12),guidedOnly:!aiReady,language}),signal:controller.signal});const data=await response.json();if(!response.ok)throw new Error(data.error||"Paustik help could not answer just now.");if(controller.signal.aborted)return;if(navigationMode&&isInternalHelpLink(data.navigateTo)){setMessages(current=>[...current,{role:"assistant",content:String(data.reply||""),actions:internalLinks(data.links)}]);close();router.push(data.navigateTo);return;}setLinks(internalLinks(data.links));if(data.notice)setVoiceNote(data.notice);else setVoiceNote("");setMessages(current=>[...current,{role:"assistant",content:String(data.reply||""),actions:data.actionable?internalLinks(data.links):undefined,availabilityAlert:data.availabilityAlert===true}]);}
  catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:"Help is unavailable. Please try again.");}
  finally{if(request.current===controller){request.current=null;setBusy(false);}}
 }
 async function changeAvailabilityAlert(){
  const cancelling=availabilityState==="saved";
  setAvailabilityState(cancelling?"cancelling":"saving");
  setAvailabilityNote("");
  try {
   const response=await fetch("/api/assistant?task=sattu-alert",{method:"POST",headers:{"Content-Type":"text/plain"},body:cancelling?"cancel":"subscribe"});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||"Paustik could not save the alert.");
   setAvailabilityState(data.subscribed?"saved":"idle");
   setAvailabilityNote(data.subscribed?"One-time email alert saved.":"Email alert cancelled.");
  }catch(error){
   setAvailabilityState(cancelling?"saved":"idle");
   setAvailabilityNote(error instanceof Error?error.message:"Paustik could not save the alert.");
  }
 }
 function clearChat(){stopVoice();setMessages([starter]);setDraft("");setError("");setVoiceNote("");}
 return <div className="pausstik-assistant">
  {open&&<section id="paustik-help-panel" className="pausstik-chat-panel" role="dialog" aria-label={t("Paustik help")}>
   <header><span className="assistant-mark" aria-hidden="true"><Image className="paustik-help-portrait" src="/assets/paustik-help-headset.jpg" width={38} height={38} alt=""/></span><div><strong><UiText text="Ask Paustik"/></strong><small><UiText text="Voice & text"/></small></div><button type="button" className="read-reply" onClick={readAloud} disabled={busy||listening||!!recordingPhase} aria-label={t(speaking?"Stop reading":"Read reply aloud")} aria-pressed={speaking}><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none"><path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14"/></svg></button><button type="button" aria-label="Close Paustik help" onClick={close}>×</button></header>
   <div className="pausstik-chat-messages" aria-live="polite">{messages.map((m,i)=><div key={i+"-"+m.role} className={"pausstik-chat-message "+m.role}>
    <p className="paustik-help-reply"><UiText text={m.content.replace(/\*\*([^*\n]+)\*\*/g,"$1")}/></p>
    {i===0&&<nav className="pk-help-topics" aria-label={t("Help topics")}>
     {["Track my order","Check my refund","Use Paustik Pay","Reserve a meal","Change delivery address","Download the app"].map(topic=><button key={topic} type="button" disabled={busy||listening||!!recordingPhase} onClick={()=>void send(undefined,topic)}>{t(topic)}</button>)}
    </nav>}
    {m.actions&&m.actions.length>0&&<nav className="paustik-help-actions paustik-reply-actions" aria-label={t("Open in Paustik")}>{m.actions.map(link=><Link key={link.href} href={link.href} onClick={close}><UiText text={link.label}/> →</Link>)}</nav>}
    {m.availabilityAlert&&i===messages.length-1&&<div className="paustik-help-actions paustik-reply-actions"><button type="button" disabled={availabilityState==="saving"||availabilityState==="cancelling"} onClick={()=>void changeAvailabilityAlert()}><UiText text={availabilityState==="saved"?"Cancel email alert":"Email me when sattu is available"}/></button>{availabilityNote&&<p role="status">{availabilityNote}</p>}</div>}
   </div>)}{links.some(l=>l.href.startsWith("/mother/dashboard"))&&<KitchenGuide inHelp/>}<div ref={latest}/>{busy&&<p className="pausstik-chat-message assistant assistant-pending"><UiText text="Finding guidance…"/></p>}{error&&<p className="pausstik-chat-error" role="alert">{error}</p>}</div>
   {voiceNote&&<small className="paustik-voice-note" role="status"><UiText text={voiceNote}/></small>}
   <form className="help-composer" onSubmit={event=>void send(event)}>
    <label className="visually-hidden" htmlFor="pausstik-question">Ask Paustik</label>
    <textarea rows={1} id="pausstik-question" aria-describedby={aiReady?"paustik-ai-note":undefined} value={draft} onChange={e=>setDraft(e.target.value)} placeholder={t("Ask Paustik…")} maxLength={1200} disabled={busy||Boolean(recordingPhase)||listening} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send();}}}/>
    <button type="button" ref={voiceTrigger} className={"paustik-voice-trigger"+(listening||recordingPhase==="recording"?" is-listening":"")} onClick={talk} disabled={busy||recordingPhase==="opening"||recordingPhase==="transcribing"} aria-pressed={listening||recordingPhase==="recording"} aria-describedby={canRecord?"paustik-recording-note":undefined} aria-label={t(recordingPhase==="recording"?"Transcribe recording":listening?"Stop listening":"Voice help")}>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">{listening||recordingPhase==="recording"?<rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor"/>:<><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5m-4 0h8"/></>}</svg>
    </button>
    <button type="submit" aria-label={t("Send message")} disabled={busy||listening||Boolean(recordingPhase)||!draft.trim()}>↑</button>
   </form>
   <details className="help-disclaimer"><summary><UiText text="Disclaimer & options"/></summary>
    <p id="paustik-recording-note"><UiText text={canRecord?"Voice Help sends up to 20 seconds of microphone audio to OpenAI for transcription. Review your draft before sending.":canTalk?"Your browser’s speech service turns up to 20 seconds of audio into an editable draft.":"Voice input is unavailable in this browser. You can still type."}/></p>
    {aiReady&&<p id="paustik-ai-note"><UiText text="Live AI sends your chat messages to OpenAI. Keep personal details out of chat."/></p>}
    <p><UiText text="App guidance only. Never share passwords, payment details or sign-in codes."/></p>
    <details className="paustik-help-link-menu"><summary><UiText text="Your workspace links"/></summary><nav className="paustik-help-actions">{links.map(link=><Link key={link.href} href={link.href} onClick={close}><UiText text={link.label}/></Link>)}</nav></details>
   
    <button type="button" className="plain-button" disabled={busy} onClick={clearChat}><UiText text="Clear chat"/></button>
   </details>
  </section>}
  <button className="pausstik-assistant-launcher" type="button" aria-label={t(open?"Close help":"Paustik help")} aria-controls="paustik-help-panel" aria-expanded={open} onClick={()=>open?close():setOpen(true)}><Image className="paustik-help-portrait" src="/assets/paustik-help-headset.jpg" width={44} height={44} alt=""/><span className={footer?"footer-nav-label":"visually-hidden"}>{footer?t("Help"):open?t("Close help"):t("Paustik help")}</span></button>
 </div>;
}
