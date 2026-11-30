import Link from "next/link";
import Image from "next/image";
import {LocalDeliveryStory} from "@/components/local-delivery-story";
import {UiText} from "@/components/ui-language";
export const metadata={title:"Local delivery partners | Paustik"};
export default function DeliveryGuide(){return <main className="delivery-guide">
 <header className="delivery-guide-head eh-container"><span><UiText text="For delivery partners"/></span><h1><UiText text="Bring a little home to someone nearby."/></h1><p><UiText text="Local kitchens cook. Available local partners collect and deliver. Choose when to go online and check the ready orders offered in your service area."/></p><div className="local-delivery-actions"><Link className="button" href="/join/delivery"><UiText text="Become a Delivery Partner"/> →</Link><Link href="/delivery/dashboard"><UiText text="Already a partner? Sign in"/> →</Link></div></header>
 <figure className="delivery-poster eh-container"><Image src="/assets/paustik-local-delivery-poster-v1.png" alt="Illustrative Mother Kitchen handover to a local delivery partner" width={1122} height={1402} sizes="(max-width:720px) 92vw, 560px"/><figcaption><UiText text="Illustrative app preview"/></figcaption><a href="/assets/paustik-local-delivery-poster-v1.png" download><UiText text="Download"/> ↓</a></figure>
 <LocalDeliveryStory/>
 <section className="eh-container delivery-guide-note"><h2><UiText text="Before your first pickup"/></h2><p><UiText text="Create a delivery partner account and complete the required approval. After approval, open your delivery workspace, set availability and review the pickup details before accepting. Never collect an order until the kitchen has confirmed it is ready."/></p><p><UiText text="Delivery estimates depend on preparation, distance and partner availability. This is not a promise of instant delivery or guaranteed jobs."/></p><Link href="/help#courier-onboarding"><UiText text="Help & support"/> →</Link></section>
 </main>;}
