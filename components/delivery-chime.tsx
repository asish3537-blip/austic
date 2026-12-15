"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { UiText } from "@/components/ui-language";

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

  const play = useCallback(() => {
    const context = audio.current;
    if (!context || context.state !== "running") return;
    const start = context.currentTime + 0.02;
    [660, 880, 1047, 880].forEach((pitch, index) => {
      const note = context.createOscillator();
      const gain = context.createGain();
      const at = start + index * 0.17;
      note.frequency.value = pitch;
      gain.gain.setValueAtTime(0.001, at);
      gain.gain.exponentialRampToValueAtTime(0.18, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.15);
      note.connect(gain).connect(context.destination);
      note.onended = () => {
        note.disconnect();
        gain.disconnect();
        if (index === 3 && audio.current === context && context.state === "running") {
          setLastPlayed(Date.now());
        }
      };
      note.start(at);
      note.stop(at + 0.16);
    });
  }, []);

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
    const sync = window.setTimeout(() => setEnabled(enabledRef.current), 0);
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

  return { enabled, ready, unavailable, lastPlayed, toggle, play };
}

export function DeliveryChimeControl({ chime }: { chime: ReturnType<typeof useDeliveryChime> }) {
  return <div className="delivery-chime-control">
    <button type="button" className="button button-small" aria-pressed={chime.enabled} onClick={() => void chime.toggle()}>
      <UiText text={chime.enabled ? "Mute delivery sound" : "Enable delivery sound"}/>
    </button>
    <small role="status">
      {chime.enabled && chime.unavailable ? <UiText text="Sound could not start. Check your browser audio settings."/>
        : chime.enabled && chime.lastPlayed ? <><UiText text="Last chime:"/> {new Date(chime.lastPlayed).toLocaleTimeString()}</>
        : chime.enabled && chime.ready ? <UiText text="Sound enabled for new jobs in this tab."/>
        : chime.enabled ? <UiText text="Sound is on. Interact with the page once to allow the browser to play it."/>
        : <UiText text="Enable sound to hear new jobs in this tab."/>}
    </small>
  </div>;
}
