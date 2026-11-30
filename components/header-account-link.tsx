"use client";

import Link from "next/link";
import { OpenPaustikAppLink } from "@/components/open-paustik-app-link";
import { usePathname } from "next/navigation";
import { UiText } from "@/components/ui-language";
import { isSchoolRoute } from "@/lib/service-brand";

export function HeaderAccountLink() {
  const school = isSchoolRoute(usePathname());
  if (!school) return <OpenPaustikAppLink className="header-account-entry" href="/#download"/>;
  return <Link className="header-account-entry" href="/scoofoo/app">
    <UiText text="Open app"/>
  </Link>;
}
