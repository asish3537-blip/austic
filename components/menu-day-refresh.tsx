"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { indiaDate } from "@/lib/service-windows";

// Re-fetch the server catalogue at IST midnight, including after a sleeping tab resumes.
export function MenuDayRefresh({ day }: { day: string }) {
  const router = useRouter();
  useEffect(() => {
    const check = () => {
      if (!document.hidden && indiaDate() !== day) router.refresh();
    };
    const next = Date.parse(day + "T00:00:00+05:30") + 86_400_000;
    const timer = window.setTimeout(check, Math.max(0, next - Date.now() + 100));
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
    };
  }, [day, router]);
  return null;
}
