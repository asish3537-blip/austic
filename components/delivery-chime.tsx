"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { UiText } from "@/components/ui-language";

export const incoming = {
  meal:"Incoming Paustik delivery",
  asap:"Incoming ASAP delivery",
  product:"Incoming home product delivery"
};
let nextRingAt = 0;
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

  const speaking = useRef<SpeechSynthesisUtterance|null>(null);
  const notes = useRef(new Set<OscillatorNode>());
  const silence = useCallback(() => {
    if(speaking.current){
      speaking.current=null;
      window.speechSynthesis?.cancel();
    }
    for (const note of notes.current) { try {note.stop();} catch {} }
    notes.current.clear();
  }, []);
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
          env.gain.exponentialRampToValueAtTime([.30,.166,.070][k],at+.005);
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

  const announce=useCallback((kind?:keyof typeof incoming)=>{
    if(!enabledRef.current || document.hidden)return;
    if(!kind || !window.speechSynthesis || !window.SpeechSynthesisUtterance){play();return;}
    const engine=window.speechSynthesis;
    if(engine.speaking||engine.pending)return;
    try{
      const line=new SpeechSynthesisUtterance(incoming[kind]);
      line.lang="en-IN";
      line.volume=1;
      line.rate=.94;
      speaking.current=line;
      line.onend=()=>{if(speaking.current===line){speaking.current=null;setLastPlayed(Date.now());}};
      line.onerror=()=>{if(speaking.current===line){speaking.current=null;play();}};
      engine.speak(line);
    }catch{speaking.current=null;play();}
  },[play]);
  const prepare = useCallback(async () => {
    if (!active || !enabledRef.current) return;
    try {
      const context = audio.current ?? new AudioContext();
      audio.current = context;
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
    const sync = window.setTimeout(() => {setEnabled(enabledRef.current);if(enabledRef.current)void prepare();}, 0);
    const unlock = (event: Event) => {
      if (event.isTrusted && audio.current?.state !== "running") void prepare();
    };
    window.addEventListener("click", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.clearTimeout(sync);
      window.removeEventListener("click", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [active, preferenceKey, prepare]);

  async function toggle() {
    const next = !enabledRef.current;
    enabledRef.current = next;
    setEnabled(next);
    try { if (next) localStorage.removeItem(preferenceKey); else localStorage.setItem(preferenceKey, "1"); } catch {}
    if (next) {
      await prepare();
    } else {
      const context = audio.current;
      audio.current = null;
      if (context) void context.close().catch(() => {});
      setReady(false);
    }
  }

  useEffect(()=>{
    const resume=()=>{if(!document.hidden && enabledRef.current && audio.current?.state!=="running")void prepare();};
    document.addEventListener("visibilitychange",resume);
    return ()=>document.removeEventListener("visibilitychange",resume);
  },[prepare]);
  async function preview(kind?:keyof typeof incoming){await prepare();announce(kind??(scope==="asap"?"asap":scope==="meal"?"meal":undefined));}
  return { enabled, ready, unavailable, lastPlayed, toggle, play, announce, silence, preview };
}

export function useOfferRing(chime:ReturnType<typeof useDeliveryChime>, key:string|undefined, deadline?:string,kind?:keyof typeof incoming) {
  const {enabled,ready,announce,silence}=chime;
  useEffect(()=>{
    if(!key||!enabled||!ready)return;
    const end=deadline?Date.parse(deadline):Infinity;
    if(!(end>Date.now()))return;
    const ring=()=>{if(!document.hidden&&Date.now()<end)announce(kind);else silence();};
    ring();
    const timer=window.setInterval(ring,3600);
    const expiry=Number.isFinite(end)?window.setTimeout(()=>{window.clearInterval(timer);silence();},Math.min(end-Date.now(),2147483647)):undefined;
    document.addEventListener("visibilitychange",ring);
    return ()=>{window.clearTimeout(expiry);window.clearInterval(timer);document.removeEventListener("visibilitychange",ring);silence();};
  },[key,enabled,ready,announce,silence,deadline,kind]);
}

export function DeliveryChimeControl({ chime }: { chime: ReturnType<typeof useDeliveryChime> }) {
  return <div className="delivery-chime-control">
    <button type="button" className="button button-small" aria-pressed={chime.enabled} onClick={() => void chime.toggle()}>
      <UiText text={chime.enabled ? "Mute delivery sound" : "Enable delivery sound"}/>
    </button>
    {chime.enabled&&<button type="button" className="asap-listen" onClick={()=>void chime.preview()}><UiText text="Test ringtone"/></button>}
    <small role="status">
      {chime.enabled && chime.unavailable ? <UiText text="Sound could not start. Check your browser audio settings."/>
        : chime.enabled && chime.lastPlayed ? <><UiText text="Last chime:"/> {new Date(chime.lastPlayed).toLocaleTimeString()}</>
        : chime.enabled && chime.ready ? <UiText text="Sound enabled for new jobs in this tab."/>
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
