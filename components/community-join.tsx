import Image from "next/image";
import Link from "next/link";
import {AppIcon} from "./app-icon";
import {AsapWordmark} from "./asap-delivery-brand";
import {SupportLinks} from "./support-links";
import {UiText} from "./ui-language";

export function CommunityJoin({download="anchor"}:{download?:"hidden"|"link"|"anchor"}){
  return <section className="community-join" aria-labelledby="community-title">
    <div className="community-heading"><span className="eyebrow"><UiText text="A little home. A shared opportunity."/></span><h2 id="community-title"><UiText text="Join the neighbourhood"/></h2><p><UiText text="Cook, deliver or find your next meal. There is a place for you here."/></p></div>
    <div className="community-cards">
      <article className="community-card community-kitchen"><div className="community-card-visual"><span className="community-card-icon"><AppIcon name="meal"/></span></div><h3><UiText text="Paustik Kitchen"/></h3><p><UiText text="Share your home-style cooking with nearby families. List meals and homemade foods from your kitchen."/></p><Link className="community-cta" href="/join/mother"><UiText text="Start your kitchen"/><span aria-hidden="true">→</span></Link></article>
      <article className="community-card community-delivery"><div className="community-card-visual"><span className="community-card-icon"><AppIcon name="jobs"/></span></div><h3><UiText text="ASAP Delivery"/></h3><p><UiText text="Help good food reach your neighbourhood. Explore local meal and tiffin delivery opportunities."/></p><Link className="community-cta" href="/delivery-guide"><UiText text="Explore delivery work"/><span aria-hidden="true">→</span></Link></article>
      {download!=="hidden"&&<article className="community-card community-download"><div className="community-card-visual"><div className="community-device" aria-hidden="true"><Image src="/assets/paustik-green-k-wordmark.png" alt="" width={104} height={42}/><span><AppIcon name="meal"/><AppIcon name="orders"/><AppIcon name="route"/></span></div></div><h3><UiText text="Take Paustik with you"/></h3><p><UiText text="Nearby kitchens, your meals and order updates, together in the Android app."/></p><Link className="community-cta" href={download==="anchor"?"#download":"/install"}><UiText text="Get the app"/><span aria-hidden="true">↓</span></Link></article>}
    </div>
    <div className="community-support"><SupportLinks showWhatsApp={false}/><span className="community-brand-note"><AsapWordmark/><UiText text="A Paustik service"/></span></div>
  </section>;
}
