import Link from "next/link";
import {PartnerHero} from "@/components/partner-hero";
import {LocalDeliveryStory} from "@/components/local-delivery-story";
import {UiText} from "@/components/ui-language";
export const metadata={title:"Local delivery partners | Paustik"};
export default function DeliveryGuide(){return <main className="delivery-guide">
 <PartnerHero role="delivery"/>
 <LocalDeliveryStory/>
 <section className="eh-container delivery-guide-note"><h2><UiText text="Before your first pickup"/></h2><p><UiText text="Create a delivery partner account and complete the required approval. After approval, open your delivery workspace, set availability and review the pickup details before accepting. Never collect an order until the kitchen has confirmed it is ready."/></p><p><UiText text="Delivery estimates depend on preparation, distance and partner availability. This is not a promise of instant delivery or guaranteed jobs."/></p><Link href="/help#courier-onboarding"><UiText text="Help & support"/> →</Link></section>
 </main>;}
