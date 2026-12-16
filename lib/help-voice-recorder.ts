import { HELP_AUDIO_FORMATS, HELP_AUDIO_MAX_BYTES, helpAudioType } from "@/lib/help-audio";

const recordingLimitMs = 20_000;

export function canRecordHelpVoice() {
  return window.isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== "undefined" && Object.keys(HELP_AUDIO_FORMATS).some(type => MediaRecorder.isTypeSupported(type));
}

export function recordHelpVoice(callbacks: {
  phase: (phase: "recording" | "transcribing") => void;
  transcript: (text: string) => void;
  error: (message: string) => void;
  ended: () => void;
}) {
  const controller = new AbortController();
  const { signal } = controller;
  const chunks: Blob[] = [];
  let size = 0;
  let stream: MediaStream | undefined;
  let recorder: MediaRecorder | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function releaseMicrophone() {
    clearTimeout(timer);
    stream?.getTracks().forEach(track => track.stop());
  }

  function finish() {
    if (recorder?.state === "recording") recorder.stop();
    releaseMicrophone();
  }

  function cancel() {
    controller.abort();
    finish();
    callbacks.ended();
  }

  async function transcribe(type: string) {
    releaseMicrophone();
    if (signal.aborted) return;
    try {
      if (size === 0) {
        callbacks.error("No audio was recorded. Try again or type your question.");
        return;
      }
      callbacks.phase("transcribing");
      const response = await fetch("/api/assistant?task=transcribe", {
        method: "POST",
        headers: { "Content-Type": type },
        body: new Blob(chunks, { type }),
        signal,
      });
      const result = await response.json().catch(() => null);
      if (signal.aborted) return;
      if (!response.ok || typeof result?.text !== "string") {
        callbacks.error(result?.error || "Voice transcription is unavailable. Try again or type your question.");
        return;
      }
      callbacks.transcript(result.text);
    } catch {
      if (!signal.aborted) callbacks.error("Voice transcription is unavailable. Try again or type your question.");
    } finally {
      if (!signal.aborted) callbacks.ended();
    }
  }

  async function start() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (signal.aborted) {
        releaseMicrophone();
        return;
      }
      const preferredType = Object.keys(HELP_AUDIO_FORMATS).find(type => MediaRecorder.isTypeSupported(type));
      recorder = new MediaRecorder(stream, { mimeType: preferredType, audioBitsPerSecond: 64_000 });
      const audioType = helpAudioType(recorder.mimeType || preferredType || "");
      if (!audioType) throw new Error("No compatible recording format");
      recorder.ondataavailable = ({ data }) => {
        if (signal.aborted) return;
        size += data.size;
        if (size > HELP_AUDIO_MAX_BYTES) {
          cancel();
          callbacks.error("That recording was too large. Try a shorter question.");
          return;
        }
        if (data.size > 0) chunks.push(data);
      };
      recorder.onstop = () => void transcribe(audioType);
      recorder.onerror = () => {
        cancel();
        callbacks.error("The microphone stopped recording. Try again or type your question.");
      };
      recorder.start(250);
      callbacks.phase("recording");
      timer = setTimeout(finish, recordingLimitMs);
    } catch (error) {
      releaseMicrophone();
      if (signal.aborted) return;
      const code = error instanceof DOMException ? error.name : "";
      callbacks.error(code === "NotAllowedError"
        ? "Microphone permission was denied. Allow it for Paustik or type your question."
        : code === "NotFoundError" || code === "NotReadableError"
          ? "No microphone is available. Check your device or type your question."
          : "The microphone could not start. Try again or type your question.");
      callbacks.ended();
    }
  }

  void start();
  return { finish, cancel };
}
