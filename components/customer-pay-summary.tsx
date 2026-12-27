"use client";

import {useEffect, useState} from "react";
import Link from "next/link";
import {useUiLanguage} from "@/components/ui-language";
import {AppIcon} from "@/components/app-icon";

export function CustomerPaySummary() {
  const {locale,language} = useUiLanguage();
  const [balance, setBalance] = useState<number | null>(null);
  useEffect(() => {
    let controller: AbortController | undefined;
    async function load() {
      controller?.abort();
      controller = new AbortController();
      const {signal} = controller;
      try {
        const response = await fetch("/api/customer/wallet?summary=1", {cache:"no-store", signal});
        const data = response.ok ? await response.json() : null;
        if (!signal.aborted) setBalance(Number.isFinite(data?.balance) ? data.balance : null);
      } catch {
        if (!signal.aborted) setBalance(null);
      }
    }
    void load();
    window.addEventListener("paustik-wallet-updated", load);
    window.addEventListener("pageshow", load);
    return () => {
      controller?.abort();
      window.removeEventListener("paustik-wallet-updated", load);
      window.removeEventListener("pageshow", load);
    };
  }, []);
  return <Link href="/customer/wallet" prefetch={false} className="customer-pay-summary">
    <span className="role-summary-icon"><AppIcon name="pay"/></span>
    <span><strong>Paustik Pay</strong><small>{language==="hi"?"उपलब्ध क्रेडिट":language==="or"?"ଉପଲବ୍ଧ କ୍ରେଡିଟ୍":"Available credit"}</small></span>
    <strong className="summary-amount" aria-live="polite">{balance === null ? "—" :
      new Intl.NumberFormat(locale, {style:"currency",currency:"INR"}).format(balance)}</strong>
  </Link>;
}
