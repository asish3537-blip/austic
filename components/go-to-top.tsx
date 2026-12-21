"use client";

import { useUiLanguage } from "./ui-language";

export function GoToTop() {
  const {t}=useUiLanguage();
  return <a className="go-to-top" href="#paustik-page-top" aria-label={t("Go to the top")} title={t("Go to the top")}><span aria-hidden="true">↑</span></a>;
}
