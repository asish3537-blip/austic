import {GuestOnly} from "@/components/session-view";
import Image from "next/image";
import Link from "next/link";
import {HeroFoodVideo} from "@/components/hero-food-video";
import {UiText} from "@/components/ui-language";

export function PartnerHero({role}:{role:"mother"|"delivery"}) {
  const kitchen=role==="mother";
  return <header className={kitchen?"partner-hero eh-container mother-film":"partner-hero eh-container"}>
    {kitchen&&<HeroFoodVideo/>}
    <div>
      <h1><UiText text={kitchen?"Make your cooking count":"Ride with ASAP Delivery"}/></h1>
      <p><UiText text={kitchen?"Build a home-food business at your own pace. Choose your menu and capacity, cook for nearby families, and track your earnings.":"Earn through local meal and tiffin deliveries. Go online when available, accept jobs and track your earnings."}/></p>
      <div className="partner-actions">
        <GuestOnly><Link className="button" href={kitchen?"/join/mother":"/join/delivery"}><UiText text={kitchen?"Start your application":"Join as a delivery partner"}/> →</Link></GuestOnly>
        <Link href={kitchen?"/mother/dashboard":"/delivery/dashboard"}><UiText text={kitchen?"Open your kitchen":"Open delivery workspace"}/></Link>
      </div>

    </div>
    {!kitchen&&<Image src="/assets/paustik-local-delivery-poster-v1.png" width={480} height={300} alt=""/>}
  </header>;
}
