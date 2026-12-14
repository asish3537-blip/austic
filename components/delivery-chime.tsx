"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { UiText } from "@/components/ui-language";

export function useDeliveryChime() {
  const audio = useRef<AudioContext | null>(null);
  const [enabled, setEnabled] = useState(false);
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

  async function toggle() {
    if (enabled) {
      const context = audio.current;
      audio.current = null;
      if (context) void context.close().catch(() => {});
      setEnabled(false);
      return;
    }
    try {
      const context = audio.current ?? new AudioContext();
      audio.current = context;
      if (context.state !== "running") await context.resume();
      if (audio.current !== context) return;
      setEnabled(context.state === "running");
      setUnavailable(context.state !== "running");
    } catch {
      setUnavailable(true);
    }
  }

  return { enabled, unavailable, lastPlayed, toggle, play };
}

export function DeliveryChimeControl({ chime }: { chime: ReturnType<typeof useDeliveryChime> }) {
  return <div className="delivery-chime-control">
    <button type="button" className="button button-small" aria-pressed={chime.enabled} onClick={() => void chime.toggle()}>
      <UiText text={chime.enabled ? "Mute delivery sound" : "Enable delivery sound"}/>
    </button>
    <small role="status">
      {chime.unavailable ? <UiText text="Sound could not start. Check your browser audio settings."/>
        : chime.enabled && chime.lastPlayed ? <><UiText text="Last chime:"/> {new Date(chime.lastPlayed).toLocaleTimeString()}</>
        : chime.enabled ? <UiText text="Sound enabled for new jobs in this tab."/>
        : <UiText text="Enable sound to hear new jobs in this tab."/>}
    </small>
  </div>;
}
