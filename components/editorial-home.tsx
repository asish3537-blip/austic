import Image from "next/image";
import Link from "next/link";
import {getCurrentUser,roleHome} from "@/lib/auth";
import {TastingInvite} from "@/components/tasting-invite";
import {AppFeatureShowcase} from "@/components/duo-showcase";
import {AsapWordmark} from "@/components/asap-delivery-brand";
import {ScoofooWordmark} from "@/components/scoofoo-wordmark";
import {FeaturedKitchens} from "@/components/featured-kitchens";
import {HeroFoodVideo} from "@/components/hero-food-video";
import {SupportLinks} from "@/components/support-links";
import {MealShortcuts} from "@/components/meal-shortcuts";
import { HomeVoiceButton } from "@/components/home-voice-button";
import {UiText} from "@/components/ui-language";

export async function EditorialHome(){
 const user=await getCurrentUser();
 const customer=user?.role==="CUSTOMER";
 return <main className="editorial-home app-landing">
   <section className="welcome-film" aria-labelledby="eh-title">
     <HeroFoodVideo/>
     <div className="welcome-body">
       <small><UiText text="From a Mother Kitchen to your table"/></small>
       <h1 id="eh-title"><UiText text="A little home. In every meal."/></h1>
       <p><UiText text="Home-style food, lovingly cooked by mothers in your neighbourhood. Find your everyday comfort, one fresh meal at a time."/></p>
       <nav>
         <Link href={user?roleHome(user):"/sign-up"}><UiText text={user?"My account":"Create your account"}/> →</Link>
         <Link href={user?"/browse":"/sign-in"}><UiText text={user?"Browse meals":"Sign in"}/> →</Link>
       </nav>
       <div><UiText text="Support local mothers. Enjoy home-style meals nearby."/></div>
     </div>
   </section>
   <div className="landing-inner">
     <form role="search" action={customer?"/customer/dashboard#customer-discover":"/browse#nearby-kitchens"} className="landing-search">
       <label><span className="visually-hidden"><UiText text="Search kitchens or meals"/></span>
         <input type="search" name="q" placeholder="Dalma, paneer…" maxLength={100}/></label>
       <HomeVoiceButton/>
       <button type="submit"><UiText text="Search"/></button>
     </form>
     <MealShortcuts customer={customer}/>
     <nav className="service-pair">
       <Link id="asap-delivery" href="/asap"><AsapWordmark/><small><UiText text="Send a tiffin or small product"/></small></Link>
       <Link href="/scoofoo"><ScoofooWordmark/><small><UiText text="School tiffins"/></small></Link>
     </nav>
     <TastingInvite signedIn={!!user}/>
   </div>
   <div id="meal-plans"><AppFeatureShowcase/></div>
   {!user && <section className="pocket" id="download">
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
   <FeaturedKitchens/>
   <div className="eh-container home-preview-links"><SupportLinks showWhatsApp={false}/></div>
 </main>;
}
