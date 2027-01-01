"use client";
import {useState,useEffect,useRef} from "react";
import {recognitionConstructor,startVoiceCapture} from "@/lib/browser-voice";

export function useMealSearchVoice(language:string,setQuery:(text:string)=>void,open?:()=>void){
  const searchInput=useRef<HTMLInputElement>(null);
  const cancelVoice=useRef<(()=>void)|null>(null);
  const [voiceNote,setVoiceNote]=useState("");
  useEffect(()=>{
    const hide=()=>{if(document.hidden)cancelVoice.current?.();};
    document.addEventListener("visibilitychange",hide);
    return ()=>{document.removeEventListener("visibilitychange",hide);cancelVoice.current?.();};
  },[]);
  function talk(){
    open?.();
    if(cancelVoice.current){cancelVoice.current();return;}
    const ctor=recognitionConstructor(window);
    if(!ctor){
      setVoiceNote("Voice input is unavailable here. Use your keyboard microphone or type instead.");
      requestAnimationFrame(()=>searchInput.current?.focus());
      return;
    }
    setVoiceNote("Listening.");
    let finished=false;
    const stop=startVoiceCapture(ctor,{
      text:value=>setQuery(value.trim().slice(0,100)),
      error:message=>{setVoiceNote(message);requestAnimationFrame(()=>searchInput.current?.focus());},
      ended:()=>{finished=true;cancelVoice.current=null;setVoiceNote(note=>note==="Listening."?"":note);}
    },15000,language==="or"?"or-IN":language==="hi"?"hi-IN":"en-IN");
    if(!finished)cancelVoice.current=stop;
  }
  function stopVoice(){
    cancelVoice.current?.();
    setVoiceNote("");
  }
  return {talk,stopVoice,voiceNote,searchInput,listening:voiceNote==="Listening."};
}
