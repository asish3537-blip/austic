"use client";

import { useEffect, useState } from "react";
import { useUiLanguage } from "./ui-language";

export function GoToTop() {
  const { t } = useUiLanguage();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const update = () => setVisible(window.scrollY > 240);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  if (!visible) return null;
  return <a className="go-to-top" href="#paustik-page-top" aria-label={t("Go to the top")} title={t("Go to the top")}
    onClick={event => {
      event.preventDefault();
      document.getElementById("paustik-page-top")?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    }}><span aria-hidden="true">↑</span></a>;
}
