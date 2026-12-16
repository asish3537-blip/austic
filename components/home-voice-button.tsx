"use client";

import { useUiLanguage } from "@/components/ui-language";

export function HomeVoiceButton() {
  const { t } = useUiLanguage();
  return (
    <button type="button" className="home-voice-button" aria-label={t("Search Paustik by voice")}
      onClick={() => window.dispatchEvent(new Event("paustik-open-voice-help"))}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="9" y="2" width="6" height="13" rx="3" />
        <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-3 0h6" />
      </svg>
    </button>
  );
}
