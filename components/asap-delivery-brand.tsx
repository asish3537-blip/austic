import Image from "next/image";
import Link from "next/link";
import {UiText} from "@/components/ui-language";

const copy = {
  home: {
    description: "Order meals from a Mother Kitchen in Paustik. When a paid order is ready, an eligible ASAP rider can pick it up and deliver it.",
    href: "/asap",
    action: "Explore ASAP Delivery",
  },
  customer: {
    description: "Order and pay here. After the kitchen packs your meal, follow your ASAP rider’s pickup and drop-off in Paustik Orders.",
    href: "/customer/orders",
    action: "Track meal orders",
  },
  mother: {
    description: "Mark the paid, packed meal Ready for Pickup. ASAP Delivery offers it to eligible nearby riders. Share the pickup code at handover.",
    href: "/mother/dashboard#incoming-orders",
    action: "Open incoming orders",
  },
  rider: {
    description: "Go online to see eligible jobs. Accept an offer, open directions, and confirm pickup and drop-off.",
    href: "/delivery/dashboard#available-jobs",
    action: "View ASAP Delivery jobs",
  },
} as const;

export function AsapWordmark() {
  return <Image className="asap-wordmark" src="/assets/asap-wordmark.webp" width={448} height={224} alt="" unoptimized/>;
}

export function AsapBrandLink({rider = false}:{rider?: boolean}) {
  return <Link className="asap-brand-link" href={rider ? "/delivery/dashboard" : "/asap"}>
    <AsapWordmark/><span><UiText text="ASAP Delivery"/></span>
  </Link>;
}

export function AsapDeliveryCard({role}:{role: keyof typeof copy}) {
  const {description,href,action}=copy[role];
  return <section className="asap-service-card" id={role==="home" ? "asap-delivery" : undefined} aria-labelledby={`asap-title-${role}`}>
    <AsapWordmark/>
    <div>
      <h2 id={`asap-title-${role}`}><UiText text="ASAP Delivery"/></h2>
      <p><UiText text={description}/></p>
    </div>
    <Link className="button" href={href}><UiText text={action}/></Link>
  </section>;
}
