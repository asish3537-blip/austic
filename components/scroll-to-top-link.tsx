"use client";

import Link from "next/link";
import type { ReactNode } from "react";

type Props = {
  href: string;
  className?: string;
  ariaLabel: string;
  children: ReactNode;
};

export function ScrollToTopLink({ href, className, ariaLabel, children }: Props) {
  const isPaustik = href === "/";
  return (
    <Link
      href={href}
      className={className}
      aria-label={ariaLabel}
      title={isPaustik ? "Paustik home" : "Back to top"}
      onNavigate={(event) => {
        const atHome = window.location.pathname === "/" && !window.location.search && !window.location.hash;
        if (!isPaustik || atHome) {
          event.preventDefault();
          const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          window.scrollTo({ top: 0, left: 0, behavior: reduced ? "instant" : "smooth" });
          return;
        }
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      }}
    >
      {children}
    </Link>
  );
}
