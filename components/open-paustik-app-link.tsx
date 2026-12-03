"use client";

import type { MouseEvent } from "react";
import Link from "next/link";
import { UiText } from "@/components/ui-language";

const androidFallback = "https://paustik.in/app?from=download";
const androidApp = "intent://paustik.in/app#Intent;scheme=https;package=in.paustik.mobile.website;S.browser_fallback_url="
  + encodeURIComponent(androidFallback) + ";end";

export function OpenPaustikAppLink({ className, href }: { className: string; href: string }) {
  function openInstalledApp(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || !/Android/i.test(navigator.userAgent) ||
        matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches) return;
    event.preventDefault();
    window.location.assign(androidApp);
  }

  return <Link className={className} href={href} onClick={openInstalledApp}>
    <UiText text="Open app"/>
  </Link>;
}
