import Link from "next/link";

import {LocalDeliveryStory} from "@/components/local-delivery-story";
import {UiText} from "@/components/ui-language";
export const metadata={title:"Neighbourhood delivery partner onboarding",description:"Learn how to apply as an ASAP Delivery partner and handle pickups and drop-offs with Paustik.",alternates:{canonical:"/delivery-guide"}};
export default function DeliveryGuide(){return <main className="delivery-guide">
 <section className="asap-hero"><small><UiText text="ASAP Delivery"/></small><h1><UiText text="Deliver in your neighbourhood"/></h1><p><UiText text="Pick up meals from Mother Kitchens and bring home-packed tiffins to families and schools."/></p><Link href="/join/delivery"><UiText text="Register as a rider →"/></Link><Link href="/sign-in?rider=1"><UiText text="Rider sign in →"/></Link></section>
 <LocalDeliveryStory guide/>
 <section id="pickup-steps" className="eh-container delivery-guide-note"><h2><UiText text="Before your first pickup"/></h2><p><UiText text="Create a delivery partner account and complete the required approval. After approval, open your delivery workspace, set availability and review the pickup details before accepting. Never collect an order until the kitchen has confirmed it is ready."/></p><p><UiText text="Delivery estimates depend on preparation, distance and partner availability. This is not a promise of instant delivery or guaranteed jobs."/></p><Link href="/help#courier-onboarding"><UiText text="Help & support"/> →</Link></section>
 </main>;}
