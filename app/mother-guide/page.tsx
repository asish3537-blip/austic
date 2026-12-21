import {PartnerHero} from "@/components/partner-hero";
import Link from "next/link";
import {UiText} from "@/components/ui-language";
import {AppIcon} from "@/components/app-icon";
import {GuestOnly} from "@/components/session-view";
import {MotherStartGuide} from "@/components/mother-start-guide";
export const metadata={title:"Paustik Kitchen",alternates:{canonical:"/mother-guide"},description:"A practical guide to starting a home food business: FSSAI, preparation, official support and your first Paustik customers."};
export default function Page(){return <main><PartnerHero role="mother"/><div className="dashboard-shell"><MotherStartGuide/><GuestOnly><section className="mother-earn-cta" aria-labelledby="mother-earn-cta-title"><span className="mother-earn-icon"><AppIcon name="meal"/></span><h2 id="mother-earn-cta-title"><UiText text="Ready to earn from your home kitchen?"/></h2><p><UiText text="Share the food you love to cook, set your own menu, and grow a neighbourhood business with Paustik. Apply to get started; partner approval is required."/></p><Link href="/join/mother" className="mother-earn-button"><UiText text="Start your application"/> →</Link></section></GuestOnly></div></main>}
