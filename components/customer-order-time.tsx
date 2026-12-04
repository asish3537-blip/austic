"use client";

import { useEffect, useState } from "react";
import { UiText, useUiLanguage } from "@/components/ui-language";

export function CustomerOrderTime({ scheduledFor }: { scheduledFor: string }) {
  const [now, setNow] = useState<number>();
  const { locale } = useUiLanguage();

  useEffect(() => {
    const update = () => setNow(Date.now());
    const initial = window.setTimeout(update, 0);
    const interval = window.setInterval(update, 30_000);
    return () => { window.clearTimeout(initial); window.clearInterval(interval); };
  }, []);

  const date = new Date(scheduledFor);
  if (Number.isNaN(date.getTime())) return null;
  const scheduled = new Intl.DateTimeFormat(locale, {
    timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
  }).format(date);
  const minutes = now === undefined ? null : Math.ceil((date.getTime() - now) / 60_000);
  return (
    <div className="customer-order-time">
      <UiText text="Scheduled delivery" /> <time dateTime={scheduledFor}>{scheduled} IST</time>
      {minutes !== null && minutes > 0 && minutes <= 60 && (
        <span><UiText text="Scheduled in {minutes} min" values={{ minutes }} /></span>
      )}
    </div>
  );
}
