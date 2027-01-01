import {NewYearHero} from "@/components/new-year-hero";
import {newYearHeroActive} from "@/lib/new-year-hero";
import {CustomerPaySummary} from "@/components/customer-pay-summary";
import {ASAP_MAX_KM} from "@/lib/asap-rules";
import {UiText} from "@/components/ui-language";
import Link from "next/link";
import {getCurrentUser,roleHome} from "@/lib/auth";
import {AsapWorkspace} from "@/components/asap-workspace";
import {AsapWordmark} from "@/components/asap-delivery-brand";
import {AppIcon} from "@/components/app-icon";

import {SupportLinks} from "@/components/support-links";

export const metadata={title:"ASAP Delivery · Nearby tiffins"};
export default async function AsapPage(){
 const user=await getCurrentUser();
 const sender=user?.status==="ACTIVE"&&["CUSTOMER","MOTHER"].includes(user.role);
 const rider=user?.role==="DELIVERY_AGENT";
 return <main className="dashboard-shell asap-hub">
   <section className="asap-hero">

     <h1><UiText text="ASAP Delivery"/></h1>
     <p><UiText text="From your kitchen to a nearby home or school. We also deliver Paustik meal plans, one-day meals and homemade foods."/></p>
   </section>
   {user?.status==="ACTIVE"&&newYearHeroActive()&&<NewYearHero role={rider?"DELIVERY_AGENT":user.role==="MOTHER"?"MOTHER":"CUSTOMER"}/>}
   <h2><UiText text={rider?"Your delivery routes":"Where is your tiffin going?"}/></h2>
   <nav className="asap-options" aria-label="Choose a delivery">
     <Link href={rider?"/delivery/dashboard#asap-deliveries":sender?"#asap-deliveries":user?roleHome(user):"/sign-in?asap=1"}><AppIcon name="home"/><span><strong><UiText text="Home to home"/></strong><small><UiText text={rider?"Open local tiffin jobs":"Confirm the delivery fee"}/></small></span>→</Link>
     <Link href={rider?"/delivery/dashboard#school-deliveries":sender?"/school-tiffins":user?roleHome(user):"/scoofoo/app"}><AppIcon name="school"/><span><strong><UiText text="Home to school · SCOFOO"/></strong><small><UiText text={rider?"View assigned school pickups":"Request a school route with handover at reception"}/></small></span>→</Link>
   </nav>
   {!user&&<p><UiText text="Use your Paustik account to book."/> <Link href="/sign-in?rider=1"><UiText text="Rider sign in"/></Link> · <Link href="/join/delivery"><UiText text="Register with ASAP"/></Link></p>}
   {sender&&user?.role==="CUSTOMER"&&<CustomerPaySummary/>}
   {sender&&<><p><UiText text="Choose a drop-off within {count} km of pickup, measured in a straight line." values={{count:ASAP_MAX_KM}}/></p><AsapWorkspace mode="sender"/></>}
   <section className="asap-info">
    <AsapWordmark/><h2><UiText text="Paustik orders"/></h2>
    <p><UiText text="Choose delivery when you order. There’s no need to book a second pickup."/></p>
    {rider?<Link href="/delivery/dashboard"><UiText text="Open ASAP jobs →"/></Link>:user?.role==="MOTHER"?<Link href="/mother/dashboard#incoming-orders"><UiText text="Kitchen orders →"/></Link>:user?.role==="CUSTOMER"?<><Link href="/customer/orders"><UiText text="Meal orders →"/></Link> · <Link href="/customer/purchases"><UiText text="Homemade purchases →"/></Link></>:<Link href="/browse"><UiText text="Find a Mother Kitchen →"/></Link>}
   </section>
   <SupportLinks showWhatsApp={false}/>
 </main>;
}
