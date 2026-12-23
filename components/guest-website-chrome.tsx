"use client";

import {usePathname} from "next/navigation";
import {isAccountEntryPath} from "@/lib/account-entry";

export function GuestWebsiteChrome({children}:{children:React.ReactNode}) {
  return isAccountEntryPath(usePathname()) ? null : children;
}
