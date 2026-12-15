"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useUiLanguage } from "@/components/ui-language";

export function FoodShortcutRail({ children }: { children: ReactNode }) {
  const rail = useRef<HTMLElement>(null);
  const id = useId();
  const { t } = useUiLanguage();
  const [edges, setEdges] = useState({ previous: false, next: false });
  const scrollable = edges.previous || edges.next;

  useEffect(() => {
    const node = rail.current;
    if (!node) return;
    const measure = () => {
      const previous = node.scrollLeft > 1;
      const next = node.scrollWidth - node.clientWidth - node.scrollLeft > 1;
      setEdges(value => value.previous === previous && value.next === next ? value : { previous, next });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    node.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", measure);
    };
  }, []);

  function move(direction: -1 | 1) {
    const node = rail.current;
    if (!node) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollBy({ left: direction * Math.max(node.clientWidth - 44, 80), behavior: reduceMotion ? "auto" : "smooth" });
  }

  return <div className={"food-shortcut-rail" + (scrollable ? " has-arrows" : "")}>
    {scrollable && <button type="button" className="food-shortcut-arrow" aria-label={t("Previous food shortcuts")} aria-controls={id} disabled={!edges.previous} onClick={() => move(-1)}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>
    </button>}
    <nav ref={rail} id={id} className="meal-rail" aria-label={t("Browse food shortcuts")}>{children}</nav>
    {scrollable && <button type="button" className="food-shortcut-arrow" aria-label={t("More food shortcuts")} aria-controls={id} disabled={!edges.next} onClick={() => move(1)}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
    </button>}
  </div>;
}
