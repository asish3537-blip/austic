export const HELP_AUDIO_MAX_BYTES = 1024 * 1024;

export const HELP_AUDIO_FORMATS = {
  "audio/webm": "webm",
  "audio/mp4": "m4a",
  "audio/ogg": "ogg",
} as const;

export function helpAudioType(contentType: string) {
  const type = contentType.split(";")[0].trim().toLowerCase();
  return Object.hasOwn(HELP_AUDIO_FORMATS, type) ? type as keyof typeof HELP_AUDIO_FORMATS : null;
}
