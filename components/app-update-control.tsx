"use client";

import { useState } from "react";
import { useUiLanguage } from "@/components/ui-language";
import { checkForAppUpdate } from "@/lib/app-release";

const copy = {
  en: { check: "Check for app updates", checking: "Checking for updates…", current: "Your app is up to date.", ready: "An update is available.", apply: "Update now", error: "Couldn’t check for updates. Check your connection and try again." },
  hi: { check: "ऐप अपडेट जाँचें", checking: "अपडेट की जाँच हो रही है…", current: "आपका ऐप अप टू डेट है।", ready: "नया अपडेट उपलब्ध है।", apply: "अभी अपडेट करें", error: "अपडेट की जाँच नहीं हो सकी। अपना इंटरनेट कनेक्शन जाँचें और फिर कोशिश करें।" },
  or: { check: "ଆପ୍ ଅପଡେଟ୍ ଯାଞ୍ଚ କରନ୍ତୁ", checking: "ଅପଡେଟ୍ ଯାଞ୍ଚ ଚାଲିଛି…", current: "ଆପଣଙ୍କ ଆପ୍ ଅପ୍ ଟୁ ଡେଟ୍ ଅଛି।", ready: "ନୂଆ ଅପଡେଟ୍ ଉପଲବ୍ଧ ଅଛି।", apply: "ଏବେ ଅପଡେଟ୍ କରନ୍ତୁ", error: "ଅପଡେଟ୍ ଯାଞ୍ଚ ହୋଇପାରିଲା ନାହିଁ। ଇଣ୍ଟରନେଟ୍ ସଂଯୋଗ ଯାଞ୍ଚ କରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।" },
};

export function AppUpdateControl() {
  const { language } = useUiLanguage();
  const labels = copy[language];
  const [status, setStatus] = useState<"idle" | "checking" | "ready" | "current" | "error">("idle");

  async function check() {
    if (status === "ready") {
      window.location.reload();
      return;
    }
    setStatus("checking");
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 10000);
    try {
      setStatus(await checkForAppUpdate(controller.signal) ? "ready" : "current");
    } catch {
      setStatus("error");
    } finally {
      window.clearTimeout(timer);
    }
  }

  return <div className="app-update-control">
    <button type="button" className="button button-light" onClick={check} disabled={status === "checking"}>
      {status === "ready" ? labels.apply : status === "checking" ? labels.checking : labels.check}
    </button>
    <div role="status">{status !== "idle" && status !== "checking" && labels[status]}</div>
  </div>;
}
