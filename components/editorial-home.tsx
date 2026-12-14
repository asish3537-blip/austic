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
import {UiText} from "@/components/ui-language";

export async function EditorialHome(){
 const user=await getCurrentUser();
 const customer=user?.role==="CUSTOMER";
 return <main className="editorial-home app-landing">
   <div className="landing-inner">
     <form role="search" action={customer?"/customer/dashboard#customer-discover":"/browse#nearby-kitchens"} className="landing-search">
       <label><span className="visually-hidden"><UiText text="Search kitchens or meals"/></span>
         <input type="search" name="q" placeholder="Dalma, paneer…" maxLength={100}/></label>
       <button type="submit"><UiText text="Search"/></button>
     </form>
     <section className="landing-film" aria-labelledby="eh-title">
       <HeroFoodVideo/>
       <div className="landing-copy">
         <span>PAUSTIK</span>
         <h1 id="eh-title"><UiText text="A little home. In every meal."/></h1>
         <Link href={user?roleHome(user):"/browse"}><UiText text={user?"My account":"Browse meals"}/> →</Link>
       </div>
     </section>
     <nav className="landing-actions">
       {user?<><Link href="/browse"><UiText text="Browse meals"/></Link>
         <Link href="/account/settings"><UiText text="Account settings"/></Link></>:
         <><Link href="/sign-in"><UiText text="Sign in"/></Link>
         <Link href="/sign-up"><UiText text="Create your account"/></Link></>}
     </nav>
     <MealShortcuts customer={customer}/>
     <nav className="service-pair">
       <Link id="asap-delivery" href="/asap"><AsapWordmark/><small><UiText text="Send a tiffin or small product"/></small></Link>
       <Link href="/scoofoo"><ScoofooWordmark/><small><UiText text="School tiffins"/></small></Link>
     </nav>
     <TastingInvite/>
   </div>
   <div id="meal-plans"><AppFeatureShowcase/></div>
   <FeaturedKitchens/>
   <div className="eh-container home-preview-links"><SupportLinks showWhatsApp={false}/></div>
 </main>;
}
