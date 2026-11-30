"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UiText } from "@/components/ui-language";
import { isSchoolRoute } from "@/lib/service-brand";

export function HeaderAccountLink() {
  const school = isSchoolRoute(usePathname());
  return <Link className="header-account-entry" href={school ? "/scoofoo/app" : "/#download"}>
    <UiText text="Open app"/>
  </Link>;
}
