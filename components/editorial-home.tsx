import {cookies} from "next/headers";
import Image from "next/image";
import Link from "next/link";
import {getCurrentUser,roleHome} from "@/lib/auth";
import {TastingInvite} from "@/components/tasting-invite";
import {AppFeatureShowcase} from "@/components/duo-showcase";
import {AsapWordmark} from "@/components/asap-delivery-brand";


import {HeroFoodVideo} from "@/components/hero-food-video";
import {SupportLinks} from "@/components/support-links";
import {MealShortcuts} from "@/components/meal-shortcuts";

import {UiText,MealSearchInput} from "@/components/ui-language";

export async function EditorialHome(){
 const store=(await cookies()).get("__Host-paustik-store")?.value==="phonepe";
 const user=await getCurrentUser();
 const customer=user?.role==="CUSTOMER";
 return <main className="editorial-home app-landing">
   <section className="welcome-film" aria-labelledby="eh-title">
     <HeroFoodVideo/>
     <div className="welcome-body">
       <small><UiText text="From a Mother Kitchen to your table"/></small>
       <h1 id="eh-title"><UiText text="A little home. In every meal."/></h1>
       <p><UiText text="Support local mothers. Enjoy home-style meals nearby."/></p>
       <nav>
         <Link href={user?roleHome(user):"/sign-up"}><UiText text={user?"My account":"Create your account"}/> →</Link>
         <Link href={user?"/browse":"/sign-in"}><UiText text={user?"Browse meals":"Sign in"}/> →</Link>
       </nav>

     </div>
   </section>
   <div className="landing-inner">
     <form role="search" action={customer?"/customer/dashboard#customer-discover":"/browse#nearby-kitchens"} className="landing-search">
       <label><span className="visually-hidden"><UiText text="Search kitchens or meals"/></span>
         <MealSearchInput/></label>

       <button type="submit"><UiText text="Search"/></button>
     </form>
     <MealShortcuts customer={customer}/>
     <Link id="asap-delivery" className="asap-strip" href={user?.role==="DELIVERY_AGENT"?"/delivery/dashboard":"/asap"}><AsapWordmark/><span><strong><UiText text="ASAP Delivery"/></strong><small><UiText text="Home to home · ScooFoo school tiffins"/></small></span><b>→</b></Link>
     <TastingInvite signedIn={!!user}/>
   </div>
   <div id="meal-plans"><AppFeatureShowcase/></div>
   <section className="join-strip"><h2><UiText text="Join the neighbourhood"/></h2>
     <Link href="/join/mother"><strong><UiText text="Paustik Kitchen"/></strong><span><UiText text="Cook for nearby families →"/></span></Link>
     <Link href="/delivery-guide"><strong><UiText text="ASAP Delivery"/></strong><span><UiText text="Deliver meals and tiffins →"/></span></Link>
     <SupportLinks showWhatsApp={false}/>
     {!store&&user&&<Link href="/install"><UiText text="Download Paustik →"/></Link>}
   </section>
   {!store && !user && <section className="pocket" id="download">
     <div>
       <small><UiText text="A little home. In your pocket."/></small>
       <h2><UiText text="Your everyday comfort,"/> <em><UiText text="wherever you are."/></em></h2>
       <p><UiText text="Find nearby Mother Kitchens, choose your meals and follow your order. Your Paustik day, all in one place."/></p>
       <hr/>
       <Image src="/assets/paustik-green-k-wordmark.png" alt="Paustik" width={150} height={70}/>
       <h3><UiText text="Scan to get the app."/></h3>
       <Image className="pocket-qr" src="/assets/app-install-qr.png" width={180} height={180} alt="paustik.in/install" unoptimized/>
       <p>Android 2.0.5</p>
       <a className="button" href="/downloads/Paustik-2.0.5-Android.apk" download><UiText text="Download Android app"/> ↓</a>
       <Link href="/install"><UiText text="Install Paustik app"/> →</Link>
     </div>
   </section>}

 </main>;
}
