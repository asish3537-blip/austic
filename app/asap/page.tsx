import {UiText} from "@/components/ui-language";
import Link from "next/link";
import {getCurrentUser,roleHome} from "@/lib/auth";
import {AsapWorkspace} from "@/components/asap-workspace";
import {AsapWordmark} from "@/components/asap-delivery-brand";
import {AppIcon} from "@/components/app-icon";
import {ASAP_INITIAL_RUPEES} from "@/lib/asap-rules";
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
   <h2><UiText text={rider?"Your delivery routes":"Where is your tiffin going?"}/></h2>
   <nav className="asap-options" aria-label="Choose a delivery">
     <Link href={rider?"/delivery/dashboard#asap-deliveries":sender?"#asap-deliveries":user?roleHome(user):"/sign-in?asap=1"}><AppIcon name="home"/><span><strong><UiText text="Home to home"/></strong><small>{rider?"Open local tiffin jobs":"Within 15 km · from ₹"+ASAP_INITIAL_RUPEES+" · cash at pickup or drop-off"}</small></span>→</Link>
     <Link href={rider?"/delivery/dashboard#school-deliveries":sender?"/school-tiffins":user?roleHome(user):"/scoofoo/app"}><AppIcon name="school"/><span><strong><UiText text="Home to school · ScooFoo"/></strong><small>{rider?"View assigned school pickups":"Request a school route with handover at reception"}</small></span>→</Link>
   </nav>
   {!user&&<p>Use your Paustik account to book. <Link href="/sign-in?rider=1"><UiText text="Rider sign in"/></Link> · <Link href="/join/delivery"><UiText text="Register with ASAP"/></Link></p>}
   {sender&&<><p><UiText text="Choose a drop-off within 15 km of pickup, measured in a straight line."/></p><AsapWorkspace mode="sender"/></>}
   <section className="asap-info">
    <AsapWordmark/><h2><UiText text="Paustik orders"/></h2>
    <p><UiText text="Choose delivery when you order. There’s no need to book a second pickup."/></p>
    {rider?<Link href="/delivery/dashboard">Open ASAP jobs →</Link>:user?.role==="MOTHER"?<Link href="/mother/dashboard#incoming-orders">Kitchen orders →</Link>:user?.role==="CUSTOMER"?<><Link href="/customer/orders">Meal orders →</Link> · <Link href="/customer/purchases">Homemade purchases →</Link></>:<Link href="/browse">Find a Mother Kitchen →</Link>}
   </section>
   <SupportLinks showWhatsApp={false}/>
 </main>;
}
