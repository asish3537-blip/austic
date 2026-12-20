"use client";
import { useTransition } from "react";
import { useUiLanguage } from "@/components/ui-language";
import { useRouter } from "next/navigation";
export function OrdersRefresh({active}: { active: boolean }) {
  const {t}=useUiLanguage();
  const router = useRouter(); const [pending, startTransition] = useTransition();
  return <button type="button" className="orders-refresh" style={{flex:"0 0 44px",width:44,minWidth:44,height:44,padding:0,display:"inline-grid",placeItems:"center",lineHeight:1}} aria-label={t(active?"Refresh orders":"Check for new orders")} aria-busy={pending} title={t(active?"Refresh orders":"Check for new orders")} disabled={pending} onClick={() => { window.dispatchEvent(new Event("paustik-orders-refresh")); startTransition(() => router.refresh()); }}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/></svg></button>;
}
