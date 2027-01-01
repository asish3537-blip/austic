"use client";
import {createPortal} from "react-dom";
import {useState,useEffect,useRef} from "react";
import {recognitionConstructor,startVoiceCapture} from "@/lib/browser-voice";
import {canRecordHelpVoice,recordHelpVoice} from "@/lib/help-voice-recorder";
import {useUiLanguage} from "@/components/ui-language";

function VoiceField({input}:{input:HTMLInputElement}){
 const {language,t}=useUiLanguage();
 const [phase,setPhase]=useState("");
 const [note,setNote]=useState("");
 const cancel=useRef<(()=>void)|null>(null);
 const finish=useRef<(()=>void)|null>(null);
 const dialog=useRef<HTMLDialogElement>(null);
 const button=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  const node=button.current,container=input.parentElement;
  if(!node||!container)return;
  const sync=()=>{
   const r=input.getBoundingClientRect();
   const base=node.offsetParent?.getBoundingClientRect();
   if(!base)return;
   node.style.left=r.right-base.left-43+"px";
   node.style.top=r.top-base.top+(r.height-42)/2+"px";
  };
  input.classList.add("has-search-voice");
  const resize=new ResizeObserver(sync);resize.observe(input);resize.observe(container);sync();
  window.addEventListener("resize",sync);
  const stop=()=>{cancel.current?.();dialog.current?.close()};
  const outer=input.closest("dialog");outer?.addEventListener("close",stop);
  const hide=()=>{if(document.hidden)stop()};document.addEventListener("visibilitychange",hide);
  return ()=>{resize.disconnect();cancel.current?.();input.classList.remove("has-search-voice");window.removeEventListener("resize",sync);outer?.removeEventListener("close",stop);document.removeEventListener("visibilitychange",hide)};
 },[input]);
 function fill(value:string){
   if(!input.isConnected||!dialog.current?.open)return;
   const v=value.trim().slice(0,input.maxLength>0?input.maxLength:120);
   if(!v){setNote("No speech detected. Try again or type instead.");return}
   Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")?.set?.call(input,v);
   input.dispatchEvent(new Event("input",{bubbles:true}));
   dialog.current.close();input.focus();
 }
 function start(){
  setNote("");setPhase("Opening microphone…");
  const ctor=recognitionConstructor(window);
  const ended=()=>{setPhase("");cancel.current=null;finish.current=null};
  if(ctor){setPhase("Listening…");cancel.current=startVoiceCapture(ctor,{text:fill,error:setNote,ended},15000,language==="or"?"or-IN":language==="hi"?"hi-IN":"en-IN");return}
  if(!canRecordHelpVoice()){ended();setNote("Voice input is unavailable here. Use your keyboard microphone or type instead.");return}
  const recording=recordHelpVoice({phase:p=>setPhase(p==="recording"?"Recording…":"Transcribing…"),transcript:fill,error:setNote,ended});
  cancel.current=recording.cancel;finish.current=recording.finish;
 }
 return <>
   <button type="button" ref={button} className="voice-field-trigger" aria-label={t("Search Paustik by voice")} aria-haspopup="dialog" onClick={e=>{e.preventDefault();setNote("");dialog.current?.showModal()}}>
    <svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-3 0h6"/></svg>
   </button>
   {createPortal(<dialog ref={dialog} className="voice-review" aria-label={t("Voice search")} onClose={()=>{cancel.current?.();setPhase("")}}>
    <h2>{t("Search Paustik by voice")}</h2>
    <p>{t("Say a dish, kitchen or search term. Review the words in the search field. No order will be placed.")}</p>
    <small>{t("Speech may be processed by your browser’s voice service or sent to Paustik’s transcription provider. Avoid personal details.")}</small>
    <p role="status">{t(phase||note)}</p>
    {!phase&&<button type="button" onClick={start}>{t("Start speaking")}</button>}
    {phase==="Recording…"&&<button type="button" onClick={()=>finish.current?.()}>{t("Stop & transcribe")}</button>}
    <button type="button" onClick={()=>dialog.current?.close()}>{t("Cancel")}</button>
   </dialog>,document.body)}
 </>;
}
export function SearchVoice(){
 const [fields,setFields]=useState<{input:HTMLInputElement;id:number}[]>([]);
 const ids=useRef(new WeakMap<HTMLInputElement,number>()),seq=useRef(0);
 useEffect(()=>{
  let frame=0;
  const scan=()=>{
    const next=Array.from(document.querySelectorAll<HTMLInputElement>('input[type="search"], input[name="q"], input[placeholder*="search" i], input[aria-label*="search" i],input#browse-city')).filter(i=>!i.hasAttribute("data-daily-voice")&&!i.disabled&&!i.readOnly&&["text","search"].includes(i.type)&&!!i.parentElement&&!i.closest(".admin-console"));
    for(const i of next)if(!ids.current.has(i))ids.current.set(i,++seq.current);
    const keyed = next.map(input => ({input,id:ids.current.get(input)!}));
    setFields(prev=>prev.length===keyed.length&&prev.every((x,i)=>x.input===keyed[i].input)?prev:keyed);
  };
  const m=new MutationObserver(()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(scan)});
  m.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["disabled","open"]});scan();
  return ()=>{m.disconnect();cancelAnimationFrame(frame)};
 },[]);
 return <>{fields.map(({input,id})=>input.parentElement?createPortal(<VoiceField input={input}/>,input.parentElement,String(id)):null)}</>;
}