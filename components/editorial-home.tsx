import {androidDownload,androidVersion,webVersion,androidTestDownload,androidTestVersion,androidTestBuild} from "@/lib/android-download";
import {cookies} from "next/headers";
import Image from "next/image";
import Link from "next/link";
import {getCurrentUser,roleHome} from "@/lib/auth";
import {TastingInvite} from "@/components/tasting-invite";
import {AppFeatureShowcase} from "@/components/duo-showcase";
import {AsapWordmark} from "@/components/asap-delivery-brand";


import {HeroFoodVideo} from "@/components/hero-food-video";
import {CommunityJoin} from "@/components/community-join";
import {ApprovedTestimonials} from "@/components/approved-testimonials";
import {AppIcon} from "@/components/app-icon";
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
         <Link className="hero-earn-button" href="#earn-with-paustik"><AppIcon name="pay"/><UiText text="Earn with Paustik"/> <span aria-hidden="true">→</span></Link>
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
     <section id="earn-with-paustik" className="website-earn-section" aria-labelledby="website-earn-title">
       <div className="website-earn-heading"><AppIcon name="pay"/><div><h2 id="website-earn-title"><UiText text="Earn with Paustik"/></h2><p><UiText text="Cook at home or deliver nearby"/></p></div></div>
       <div className="website-earn-actions">
         <Link href={user?.role==="ADMIN"?"/mother-guide":"/join/mother"}><AppIcon name="meal"/><span><UiText text="Start a kitchen"/></span><b aria-hidden="true">→</b></Link>
         <Link href={user?.role==="ADMIN"?"/delivery-guide":"/join/delivery"}><AppIcon name="jobs"/><span><UiText text="Deliver with ASAP"/></span><b aria-hidden="true">→</b></Link>
       </div>
     </section>
     <Link id="asap-delivery" className="asap-strip" href={user?.role==="DELIVERY_AGENT"?"/delivery/dashboard":"/asap"}><AsapWordmark/><span><strong><UiText text="ASAP Delivery"/></strong><small><UiText text="Home to home · ScooFoo school tiffins"/></small></span><b>→</b></Link>
     <TastingInvite signedIn={!!user}/>
   </div>
   <div id="meal-plans"><AppFeatureShowcase/></div>
   {!user && <ApprovedTestimonials/>}
   <CommunityJoin download={store?"hidden":user?"link":"anchor"}/>
   {!store && !user && <section className="pocket" id="download">
     <div>
       <div className="pocket-copy">
       <small><UiText text="A little home. In your pocket."/></small>
       <h2><UiText text="Your everyday comfort,"/> <em><UiText text="wherever you are."/></em></h2>
       <p><UiText text="Find nearby Mother Kitchens, choose your meals and follow your order. Your Paustik day, all in one place."/></p>
       </div><div className="pocket-screen">
       <Image src="/assets/paustik-green-k-wordmark.png" alt="Paustik" width={150} height={70}/>
       <h3><UiText text="Scan to get the app."/></h3>
       <Image className="pocket-qr" src="/assets/app-install-qr.png" width={180} height={180} alt="paustik.in/install" unoptimized/>
       <p><UiText text="Android test installer"/> {androidTestVersion} · <UiText text="Build"/> {androidTestBuild}</p>
       <a className="button" href={androidTestDownload} download><UiText text="Download {version} Test APK" values={{version:androidTestVersion}}/> ↓</a>
       <p><UiText text="Testing only. Installs separately; avoid real orders and payments."/></p>
       <p><UiText text="Android installer"/> {androidVersion} · <UiText text="Web release"/> {webVersion}</p>
       <a className="button" href={androidDownload} download><UiText text="Download official Android app"/> ↓</a>
       <Link href="/install"><UiText text="Install Paustik app"/> →</Link></div>
     </div>
   </section>}

 </main>;
}
