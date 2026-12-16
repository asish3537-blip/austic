"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { AppIcon } from "@/components/app-icon";
import type { AppIcon as Icon } from "@/lib/app-navigation";
import { useUiLanguage } from "@/components/ui-language";

type Feature = {
  title: string;
  body: string;
  label: string;
  image: string;
  icon: Icon;
} & ({ href: string } | { action: () => void });

export function PartnerHighlights({ heading, features }: { heading: string; features: Feature[] }) {
  const { t } = useUiLanguage();
  const [index, setIndex] = useState(0);
  const start = useRef<React.Touch | null>(null);
  const current = features[index];
  const move = (step: number) => setIndex(i => (i + step + features.length) % features.length);
  const label = <><AppIcon name={current.icon}/>{t(current.label)}</>;

  return <div className="partner-highlights">
    <nav className="partner-feature-tabs" aria-label={heading}>
      {features.map((feature, i) =>
        <button key={feature.label} type="button" aria-pressed={i === index} onClick={() => setIndex(i)}>
          <AppIcon name={feature.icon}/>{t(feature.label)}
        </button>
      )}
    </nav>
    <section className="customer-highlights customer-home-hero customer-feature-carousel"
      aria-label={heading} aria-roledescription={t("Carousel")}
      onTouchStart={event => { start.current = event.touches[0]; }}
      onTouchEnd={event => {
        if (!start.current) return;
        const end = event.changedTouches[0];
        const dx = end.clientX - start.current.clientX;
        const dy = end.clientY - start.current.clientY;
        start.current = null;
        if (Math.abs(dx) > Math.max(50, Math.abs(dy))) move(dx < 0 ? 1 : -1);
      }}>
      <div className="hero-food-backdrop" data-parcel={current.icon === "route"} aria-hidden="true">
        <Image key={current.image} src={current.image} alt="" fill sizes="(max-width: 700px) 100vw, 1100px" />
      </div>
      <div className="highlight-content">
        <span className="eyebrow">{heading}</span>
        <div className="feature-slide-copy" aria-live="polite">
          <h2>{t(current.title)}</h2><p>{t(current.body)}</p>
        </div>
        {"action" in current
          ? <button type="button" className="feature-school-action" onClick={current.action}>{label}</button>
          : <Link className="feature-school-action" href={current.href} onClick={() => {
              if (current.href === "#school-deliveries") {
                const panel = document.getElementById("school-deliveries");
                if (panel instanceof HTMLDetailsElement) panel.open = true;
              }
            }}>{label}</Link>}
        <div className="feature-carousel-controls">
          <button type="button" aria-label={t("Previous slide")} onClick={() => move(-1)}>‹</button>
          <div role="group" aria-label={t("Choose a feature")}>
            {features.map((feature, i) => <button type="button" key={feature.label}
              aria-label={t(feature.label)} aria-pressed={index === i} onClick={() => setIndex(i)}><span/></button>)}
          </div>
          <button type="button" aria-label={t("Next slide")} onClick={() => move(1)}>›</button>
        </div>
      </div>
    </section>
  </div>;
}

export function DeliveryHighlights() {
  const { t } = useUiLanguage();
  return <PartnerHighlights heading={t("Delivery partner workspace")} features={[
    { label: "Home tiffins", icon: "route", image: "/assets/paustik-local-delivery-poster-v1.png",
      title: "Pick up a sealed tiffin", body: "Check the route and confirm each handover with its code.", href: "#asap-deliveries" },
    { label: "ASAP meal jobs", icon: "meal", image: "/assets/odia-thali.webp",
      title: "Deliver a home-cooked meal", body: "Review available orders and collect packed meals from nearby kitchens.", href: "#meal-deliveries" },
    { label: "School tiffins", icon: "school", image: "/assets/scoofoo-school-poster-v2.webp",
      title: "ScooFoo school delivery via ASAP", body: "Collect tiffins from home and hand them to school reception.", href: "#school-deliveries" },
  ]}/>;
}
