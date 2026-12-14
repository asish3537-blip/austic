import {GuestOnly} from "@/components/session-view";
import Image from "next/image";
import Link from "next/link";
import {PwaInstallButton} from "@/components/pwa-runtime";
import {UiText} from "@/components/ui-language";

export function PartnerHero({role}:{role:"mother"|"delivery"}) {
  const kitchen=role==="mother";
  return <header className="partner-hero eh-container">
    <div>
      <h1><UiText text={kitchen?"Start a Mother Kitchen":"Deliver with Paustik"}/></h1>
      <p><UiText text={kitchen?"Share your menu, set portions and preparation times, then prepare orders for your neighbourhood.":"Go online when available, accept local pickups and deliver home-style food to nearby customers."}/></p>
      <div className="partner-actions">
        <GuestOnly><Link className="button" href={kitchen?"/join/mother":"/join/delivery"}><UiText text={kitchen?"Join as a Mother Kitchen":"Join as a delivery partner"}/> →</Link></GuestOnly>
        <Link href={kitchen?"/mother/dashboard":"/delivery/dashboard"}><UiText text={kitchen?"Open your kitchen":"Open delivery workspace"}/></Link>
      </div>
      <PwaInstallButton/>
    </div>
    <Image src={kitchen?"/assets/paustik-kitchen-poster-v2.webp":"/assets/paustik-local-delivery-poster-v1.png"} width={480} height={300} alt=""/>
  </header>;
}
