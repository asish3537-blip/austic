"use client";

import { useEffect } from "react";
import { nearbyDeliveryTitle } from "@/lib/delivery-proximity";

let audio: AudioContext | undefined;
let lastBell = "";
const storageKey = "paustik-nearby-bell";

export function useNearbyDeliveryBell(items: { id: string; title: string; createdAt: string; readAt: string | null }[]) {
  useEffect(() => {
    const unlock = () => {
      if (typeof AudioContext !== "function") return;
      audio ??= new AudioContext();
      if (audio.state === "suspended") void audio.resume().catch(() => {});
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
  }, []);

  useEffect(() => {
    if (document.hidden || audio?.state !== "running") return;
    const event = items.find(item => !item.readAt && item.title === nearbyDeliveryTitle && Date.now() - Date.parse(item.createdAt) < 60_000);
    if (!event || event.id === lastBell) return;
    try {
      if (localStorage.getItem(storageKey) === event.id || localStorage.getItem("paustik-device-push-off") === "1") return;
      localStorage.setItem(storageKey, event.id);
    } catch { /* Keep the one-shot bell working if storage is unavailable. */ }
    lastBell = event.id;
    const start = audio.currentTime;
    for (const [offset, pitch] of [[0, 784], [.18, 1047]]) {
      const note = audio.createOscillator();
      const volume = audio.createGain();
      note.type = "sine";
      note.frequency.value = pitch;
      volume.gain.setValueAtTime(.0001, start + offset);
      volume.gain.exponentialRampToValueAtTime(.18, start + offset + .018);
      volume.gain.exponentialRampToValueAtTime(.0001, start + .96);
      note.connect(volume).connect(audio.destination);
      note.start(start + offset);
      note.stop(start + 1);
      note.onended = () => { note.disconnect(); volume.disconnect(); };
    }
  }, [items]);
}
