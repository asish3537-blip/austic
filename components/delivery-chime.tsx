"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { UiText } from "@/components/ui-language";
import {muteCurrentAlertEvent,enableCurrentAlertEvent,newOfferAlertEvent} from "@/lib/notification-sound";

let nextRingAt = 0;

// Push is the fast path; foreground-only polling recovers missed pushes and
// preserves the continuous order bell on Android and web.
export function useIncomingRefresh(refresh:()=>void|Promise<void>,active=true){
  useEffect(()=>{
    if(!active)return;
    let running=false;
    const check=async()=>{
      if(document.hidden||!navigator.onLine||running)return;
      running=true;try{await refresh();}finally{running=false;}
    };
    const push=(event:MessageEvent)=>{
      if(["paustik-delivery-nearby","paustik-notifications-changed"].includes(event.data?.type))void check();
    };
    window.addEventListener("online",check);
    const timer=window.setInterval(()=>void check(),20000);
    navigator.serviceWorker?.addEventListener("message",push);
    window.addEventListener("paustik-notifications-changed",check);
    document.addEventListener("visibilitychange",check);
    return()=>{window.removeEventListener("online",check);window.clearInterval(timer);navigator.serviceWorker?.removeEventListener("message",push);window.removeEventListener("paustik-notifications-changed",check);document.removeEventListener("visibilitychange",check);};
  },[refresh,active]);
}
export const incomingDeliveryLabels = {
  meal: "Incoming Paustik delivery",
  kitchen: "Incoming Paustik kitchen order",
  asap: "Incoming ASAP delivery",
  product: "Incoming home product delivery",
  school: "Incoming ScooFoo tiffin delivery",
} as const;
export const incoming = incomingDeliveryLabels;
export function useDeliveryChime(scope = "meal", active = true) {
  const preferenceKey = "paustik-delivery-sound-off:" + scope;
  const audio = useRef<AudioContext | null>(null);
  const enabledRef = useRef(true);
  const [enabled, setEnabled] = useState(true);
  const [ready, setReady] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [lastPlayed, setLastPlayed] = useState<number | null>(null);

  useEffect(() => () => {
    const context = audio.current;
    audio.current = null;
    if (context && context.state !== "closed") void context.close().catch(() => {});
  }, []);

  const notes = useRef(new Set<OscillatorNode>());
  const speaking = useRef<SpeechSynthesisUtterance | null>(null);
  const silence = useCallback(() => {
    if (speaking.current) {
      speaking.current = null;
      window.speechSynthesis?.cancel();
    }
    for (const note of notes.current) { try {note.stop();} catch {} }
    notes.current.clear();
  }, []);
  useEffect(()=>{
    if(!active)return;
    window.addEventListener(muteCurrentAlertEvent,silence);
    return()=>window.removeEventListener(muteCurrentAlertEvent,silence);
  },[active,silence]);
  const play = useCallback(() => {
    const context = audio.current;
    if (!context || context.state !== "running") return;
    if (!enabledRef.current || document.hidden || Date.now()<nextRingAt) return;
    nextRingAt=Date.now()+1900;
    const start=context.currentTime+.025;
    // Four short double-struck bells with alternating pitches and a decaying overtone.
    [0,.39,.96,1.35].forEach((offset,beat)=>{
      const base=beat%2 ? 988 : 831;
      [0,.064,.128].forEach((strike,j)=>{
        [1,1.503,2.41].forEach((ratio,k)=>{
          const at=start+offset+strike;
          const tone=context.createOscillator(), env=context.createGain();
          notes.current.add(tone);
          tone.frequency.value=base*ratio*(j===1?1.013:1);
          env.gain.setValueAtTime(.0001,at);
          env.gain.exponentialRampToValueAtTime([.15,.083,.035][k],at+.005);
          env.gain.exponentialRampToValueAtTime(.0001,at+(j===2?.32:.15));
          tone.connect(env).connect(context.destination);
          tone.onended=()=>{
            notes.current.delete(tone);tone.disconnect();env.disconnect();
            if(beat===3&&j===2&&k===2&&audio.current===context&&context.state==="running"&&context.currentTime>=at+.31)setLastPlayed(Date.now());
          };
          tone.start(at);tone.stop(at+(j===2?.33:.16));
        });
      });
    });
  }, []);

  const announce = useCallback((kind?: keyof typeof incomingDeliveryLabels) => {
    if (!enabledRef.current || document.hidden) return;
    if (!kind || !window.speechSynthesis || !window.SpeechSynthesisUtterance) { play(); return; }
    const engine = window.speechSynthesis;
    if (engine.speaking || engine.pending) { play(); return; }
    play();
    try {
      const line = new SpeechSynthesisUtterance(incomingDeliveryLabels[kind]);
      line.lang = "en-IN"; line.rate = .94; line.volume = 1;
      speaking.current = line;
      line.onend = () => { if (speaking.current === line) { speaking.current = null; setLastPlayed(Date.now()); } };
      line.onerror = () => { if (speaking.current === line) speaking.current = null; };
      engine.speak(line);
    } catch { speaking.current = null; }
  }, [play]);

  const prepare = useCallback(async () => {
    if (!active || !enabledRef.current) return;
    try {
      const AudioCtor=window.AudioContext||(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
      if(!AudioCtor)throw new Error("Audio is unavailable");
      const context = audio.current ?? new AudioCtor();
      if (!audio.current) {
        context.addEventListener("statechange",()=>{if(audio.current===context)setReady(context.state==="running");});
        audio.current = context;
      }
      if (context.state !== "running") await context.resume();
      if (audio.current !== context) return;
      setReady(context.state === "running");
      setUnavailable(context.state !== "running");
    } catch {
      setUnavailable(true);
    }
  }, [active]);

  useEffect(() => {
    if (!active) return;
    try { enabledRef.current = localStorage.getItem(preferenceKey) !== "1"; } catch {}
    const sync = window.setTimeout(() => setEnabled(enabledRef.current), 0);
    const unlock = (event: Event) => {
      if (event.isTrusted && audio.current?.state !== "running") void prepare();
    };
    window.addEventListener("click", unlock);
    window.addEventListener("touchend", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.clearTimeout(sync);
      window.removeEventListener("click", unlock);
      window.removeEventListener("touchend", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [active, preferenceKey, prepare]);

  const rearm=useCallback(()=>{
    if(enabledRef.current)return;
    enabledRef.current=true;setEnabled(true);
    try{localStorage.removeItem(preferenceKey);}catch{}
    void prepare();
  },[preferenceKey,prepare]);

  useEffect(()=>{
    if(!active)return;
    const enable=()=>{rearm();void prepare();};
    window.addEventListener(enableCurrentAlertEvent,enable);
    return()=>window.removeEventListener(enableCurrentAlertEvent,enable);
  },[active,rearm,prepare]);

  async function toggle() {
    const next = !enabledRef.current;
    enabledRef.current = next;
    setEnabled(next);
    try { if (next) localStorage.removeItem(preferenceKey); else localStorage.setItem(preferenceKey, "1"); } catch {}
    if (next) {
      await prepare();
    } else {
      silence();
      window.dispatchEvent(new Event(muteCurrentAlertEvent));
    }
  }

  async function preview(kind?:keyof typeof incomingDeliveryLabels){await prepare();announce(kind??(scope==="asap"?"asap":scope==="kitchen"?"kitchen":scope==="school"?"school":scope==="meal"?"meal":undefined));}
  return { enabled, ready, unavailable, lastPlayed, toggle, play, announce, silence, preview, rearm };
}

export function useOfferRing(chime:ReturnType<typeof useDeliveryChime>, key:string|undefined, deadline?:string,kind?:keyof typeof incomingDeliveryLabels) {
  const {enabled,ready,play,announce,silence,rearm}=chime;
  const latestKey=useRef<string|undefined>(undefined);
  useEffect(()=>{
    if(key&&key!==latestKey.current){latestKey.current=key;rearm();}
  },[key,rearm]);
  const announcedKey=useRef<string|undefined>(undefined);
  const mutedKey=useRef<string|undefined>(undefined);
  const previouslyEnabled=useRef(enabled);
  useEffect(()=>{if(enabled&&!previouslyEnabled.current)mutedKey.current=undefined;previouslyEnabled.current=enabled;},[enabled]);
  useEffect(()=>{
    if(!key||!enabled||!ready)return;
    const end=deadline?Date.parse(deadline):Infinity;
    if(!(end>Date.now()))return;
    const ring=()=>{
      if(mutedKey.current===key)return;
      if(!document.hidden&&Date.now()<end){
        if(announcedKey.current!==key){announcedKey.current=key;window.dispatchEvent(new Event(newOfferAlertEvent));announce(kind);}
        else play();
      }else silence();
    };
    const mute=()=>{mutedKey.current=key;silence();};
    const enable=()=>{mutedKey.current=undefined;ring();};
    window.addEventListener(muteCurrentAlertEvent,mute);
    window.addEventListener(enableCurrentAlertEvent,enable);
    ring();
    const timer=window.setInterval(ring,3600);
    const expiry=Number.isFinite(end)?window.setTimeout(()=>{window.clearInterval(timer);silence();},Math.min(end-Date.now(),2147483647)):undefined;
    document.addEventListener("visibilitychange",ring);
    return ()=>{window.clearTimeout(expiry);window.clearInterval(timer);document.removeEventListener("visibilitychange",ring);window.removeEventListener(muteCurrentAlertEvent,mute);window.removeEventListener(enableCurrentAlertEvent,enable);silence();};
  },[key,enabled,ready,play,announce,silence,deadline,kind]);
}

export function DeliveryChimeControl({ chime }: { chime: ReturnType<typeof useDeliveryChime> }) {
  const needsUnlock = chime.enabled && !chime.ready;
  return <div className="delivery-chime-control" id="delivery-sound" tabIndex={-1}>
    <button type="button" className="button button-small" aria-pressed={chime.enabled} onClick={() => void (needsUnlock ? chime.preview() : chime.toggle())}>
      <UiText text={needsUnlock ? "Enable delivery sound" : chime.enabled ? "Mute delivery sound" : "Enable delivery sound"}/>
    </button>
    {chime.enabled&&<button type="button" className="asap-listen" onClick={()=>void chime.preview()}><UiText text="Test ringtone"/></button>}
    <small role="status">
      {chime.enabled && chime.unavailable ? <UiText text="Sound could not start. Check your browser audio settings."/>
        : chime.enabled && chime.lastPlayed ? <><UiText text="Last chime:"/> {new Date(chime.lastPlayed).toLocaleTimeString()}</>
        : chime.enabled && chime.ready ? <UiText text="Alerts on"/>
        : chime.enabled ? <UiText text="Sound is on. Interact with the page once to allow the browser to play it."/>
        : <UiText text="Enable sound to hear new jobs in this tab."/>}
    </small>
  </div>;
}

export function useUpcomingChime(chime: ReturnType<typeof useDeliveryChime>, id?: string) {
  const played = useRef(new Set<string>());
  const {enabled,ready,play}=chime;
  useEffect(()=>{
    if(!id || !enabled || !ready || played.current.has(id)) return;
    const notify=()=>{
      if(document.hidden || played.current.has(id))return;
      played.current.add(id);
      play();
    };
    notify();
    document.addEventListener("visibilitychange",notify);
    return ()=>document.removeEventListener("visibilitychange",notify);
  },[id,enabled,ready,play]);
}
