"use client";

import {useCallback,useEffect,useRef,useSyncExternalStore} from "react";
import {nearbyDeliveryTitle} from "@/lib/delivery-proximity";
import {freshOrderSoundNotice,muteCurrentAlertEvent,enableCurrentAlertEvent,newOfferAlertEvent,type SoundNotice} from "@/lib/notification-sound";

type SoundState="enable"|"on"|"muted"|"unavailable";
let audio:AudioContext|undefined;
let state:SoundState="enable";
let armed=false;
const listeners=new Set<()=>void>();
const notes=new Set<OscillatorNode>();
const seen=new Set<string>();
const preference="paustik-order-sound-enabled";
let latestAlert="";
const nearbyKey="paustik-nearby-bell";
function changeState(next:SoundState){state=next;listeners.forEach(listener=>listener());}
function subscribe(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}
function snapshot(){return state;}
function saved(){try{return localStorage.getItem(preference)==="1";}catch{return false;}}
function stop(){for(const note of notes){try{note.stop();}catch{}}notes.clear();}
async function prepare(){
  try{
    if(typeof AudioContext!=="function")return false;
    audio??=new AudioContext();
    if(audio.state!=="running")await audio.resume();
    return audio.state==="running";
  }catch{return false;}
}
function play(){
  if(document.hidden||audio?.state!=="running")return;
  stop();
  const context=audio,start=context.currentTime;
  for(const [offset,pitch] of [[0,784],[.18,1047]]){
    const note=context.createOscillator(),volume=context.createGain();
    notes.add(note);note.type="sine";note.frequency.value=pitch;
    volume.gain.setValueAtTime(.0001,start+offset);
    volume.gain.exponentialRampToValueAtTime(.18,start+offset+.018);
    volume.gain.exponentialRampToValueAtTime(.0001,start+.96);
    note.connect(volume).connect(context.destination);
    note.start(start+offset);note.stop(start+1);
    note.onended=()=>{notes.delete(note);note.disconnect();volume.disconnect();};
  }
}
export function useNotificationSound(){
  const status=useSyncExternalStore(subscribe,snapshot,()=>"enable" as SoundState);
  const since=useRef<number|null>(null);
  useEffect(()=>{
    const unlock=()=>{
      if(audio?.state==="running")return;
      void prepare().then(ok=>{
        if(ok&&(armed||saved())){armed=true;if(state!=="muted")changeState("on");}
      });
    };
    const rearm=()=>{if(state!=="on")changeState("on");};
    window.addEventListener(newOfferAlertEvent,rearm);
    window.addEventListener("pointerdown",unlock);
    window.addEventListener("keydown",unlock);
    return()=>{window.removeEventListener(newOfferAlertEvent,rearm);window.removeEventListener("pointerdown",unlock);window.removeEventListener("keydown",unlock);};
  },[]);
  const observe=useCallback((items:readonly SoundNotice[])=>{
    const now=Date.now();
    const fresh=since.current===null?undefined:freshOrderSoundNotice(items,since.current,seen,now);
    since.current=Math.max(since.current??0,now-120_000,...items.map(item=>Date.parse(item.createdAt)).filter(Number.isFinite));
    // Retain the existing nearby-rider chime even before general alerts are enabled.
    const nearby=items.find(item=>!item.readAt&&item.title===nearbyDeliveryTitle&&now-Date.parse(item.createdAt)<60_000);
    for(const item of items)seen.add(item.id);
    while(seen.size>1000)seen.delete(seen.values().next().value!);
    if(armed&&fresh&&fresh.id!==latestAlert){
      latestAlert=fresh.id;changeState(audio?.state==="running"?"on":"enable");play();
      return;
    }
    if(!nearby||nearby.id===latestAlert||audio?.state!=="running"||document.hidden||state==="muted")return;
    try{if(localStorage.getItem(nearbyKey)===nearby.id||localStorage.getItem("paustik-device-push-off")==="1")return;localStorage.setItem(nearbyKey,nearby.id);}catch{}
    latestAlert=nearby.id;play();
  },[]);
  async function toggle(){
    if(state==="on"){
      armed=true;try{localStorage.setItem(preference,"1");}catch{}
      stop();changeState("muted");window.dispatchEvent(new Event(muteCurrentAlertEvent));return;
    }
    if(!await prepare()){changeState("unavailable");return;}
    armed=true;
    try{localStorage.setItem(preference,"1");}catch{}
    changeState("on");window.dispatchEvent(new Event(enableCurrentAlertEvent));play();
  }
  return {status,toggle,observe};
}
