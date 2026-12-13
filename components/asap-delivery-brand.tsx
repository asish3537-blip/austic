import Image from "next/image";
import Link from "next/link";
import {UiText} from "@/components/ui-language";

const copy = {
  home: {
    description: "Follow meal pickup and drop-off in Paustik.",
    href: "/asap",
  },
  customer: {
    description: "Track meal orders",
    href: "/customer/orders",
  },
  mother: {
    description: "Mark packed meals Ready for Pickup to offer them to ASAP riders.",
    href: "/mother/dashboard#incoming-orders",
  },
  rider: {
    description: "View ASAP Delivery jobs",
    href: "/delivery/dashboard#available-jobs",
  },
} as const;

export function AsapWordmark() {
  return <span className="asap-wordmark">
    <Image src="/assets/asap-wordmark-transparent.webp" width={480} height={160} alt="" unoptimized/>
    <span className="visually-hidden"><UiText text="ASAP Delivery"/></span>
  </span>;
}

export function AsapDeliveryNote({role}:{role: keyof typeof copy}) {
  const {description,href}=copy[role];
  return <div className={`asap-delivery-note asap-delivery-note--${role}`} id={role==="home" ? "asap-delivery" : undefined}>
    <Link href={href}><AsapWordmark/><span className="asap-note-copy"><UiText text={description}/></span></Link>
    {(role==="mother"||role==="customer")&&<Link href="/asap"><UiText text="Send a tiffin or small product"/></Link>}
  </div>;
}
