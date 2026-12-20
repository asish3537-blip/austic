import {PartnerHero} from "@/components/partner-hero";
import {MotherStartGuide} from "@/components/mother-start-guide";
export const metadata={title:"Paustik Kitchen",alternates:{canonical:"/mother-guide"},description:"A practical guide to starting a home food business: FSSAI, preparation, official support and your first Paustik customers."};
export default function Page(){return <main><PartnerHero role="mother"/><div className="dashboard-shell"><MotherStartGuide/></div></main>}
