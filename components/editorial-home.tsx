import { AppDownloadSection } from "@/components/app-download-section";
import {HomeRoleCarousel} from "@/components/home-role-carousel";
import {HomepageRoles,LocalDeliveryStory} from "@/components/local-delivery-story";
import {PilotCatalogSection} from "@/components/pilot-catalog-section";
import {AppIcon} from "@/components/app-icon";
import { UiText } from "@/components/ui-language";
import { HeroFoodVideo } from "@/components/hero-food-video";
import { ScoofooEntry } from "@/components/scoofoo-entry";

import {AppFeatureShowcase} from "@/components/app-feature-showcase";

import { FeaturedKitchens } from "@/components/featured-kitchens";
import Image from "next/image";
import Link from "next/link";

const mealWays=[
 {image:"/assets/paustik-kitchen-poster-v2.webp",tag:"Just one day",name:"One-time meals",copy:"Choose an available meal when you need it. No subscription required.",cta:"Explore one-time meals",href:"/customer/dashboard?mode=once#customer-discover"},
 {image:"/assets/home-meal-plans-v2.webp",tag:"Make it a routine",name:"Meal subscriptions",copy:"Find your favourite Mother Kitchen and plan 3–7 meal days at a time.",cta:"Explore meal subscriptions",href:"/customer/dashboard?mode=subscription#customer-discover"},
 {image:"/assets/paustik-homemade-poster-v2.webp",tag:"Find your flavour",name:"Homemade products",copy:"Homemade sattu, sweets, pickles and more, from Mother Kitchens near your saved delivery address.",cta:"Homemade products",href:"/customer/marketplace"},
];
export function EditorialHome(){return <main className="editorial-home">
 <div className="home-opening"><HeroFoodVideo/><section className="eh-hero eh-container" aria-label="Paustik for customers, kitchens and delivery partners">
  <HomeRoleCarousel/>

 </section>
 <AppFeatureShowcase/></div>
 <section className="eh-partner-invitation eh-container" id="asap-delivery" aria-labelledby="asap-delivery-title">
  <div><span className="eh-eyebrow"><UiText text="Local pickup and drop-off"/></span>
   <h2 id="asap-delivery-title"><UiText text="ASAP Delivery"/></h2>
   <p><UiText text="Order meals in Paustik. When the kitchen marks your meal ready, it becomes available to eligible ASAP riders for pickup. Track your delivery in Paustik."/></p>
  </div>
  <div className="eh-partner-links"><Link className="button" href="/browse"><UiText text="Browse meals"/></Link><Link className="eh-text-link" href="/asap"><UiText text="Explore ASAP Delivery"/></Link></div>
 </section>
 <HomepageRoles/><LocalDeliveryStory/>
 <section className="eh-partner-invitation eh-container" id="for-mothers"><div><span className="eh-eyebrow"><UiText text="Mother-led kitchens"/></span><h2><UiText text="Start a food business from home."/></h2><p><UiText text="Cook from home, set your availability and reach nearby customers. Turn your cooking skills into an income opportunity with Paustik."/></p></div><div className="eh-partner-links"><Link className="button" href="/join/mother"><UiText text="Become a Mother Kitchen Partner"/> →</Link><Link className="eh-text-link" href="/mother-guide"><UiText text="Start your Mother Kitchen"/> →</Link><Link className="eh-text-link" href="/join/delivery"><UiText text="Become a Delivery Partner"/> →</Link></div></section>
 <section className="eh-meals eh-container" id="customers" aria-labelledby="eh-meals-title"><span id="meal-plans" className="eh-anchor"/><span className="eh-eyebrow"><UiText text="Your daily dose of comfort"/></span><div className="eh-section-heading"><h2 id="eh-meals-title"><UiText text="What feels like home today?"/></h2><p><UiText text="Choose your kitchen."/><br/><UiText text="Find your kind of food."/></p></div><div className="eh-meal-grid">{mealWays.map(m=><article className="eh-meal-card" key={m.name}><Link className="eh-meal-photo" href={m.href} aria-label={m.cta}><Image src={m.image} alt={m.name+" — food inspiration"} fill sizes="(max-width: 700px) 100vw, 33vw"/><span><UiText text={m.tag}/></span></Link><h3><UiText text={m.name}/></h3><p><UiText text={m.copy}/></p><Link href={m.href} className="eh-card-link"><UiText text={m.cta}/> ↗</Link></article>)}</div><p className="eh-photo-note"><UiText text="Meal inspiration pictured. Actual dishes and availability vary by kitchen."/></p><div className="eh-prices" aria-label="Starting meal prices"><div><span><UiText text="Simple, clear starting prices"/></span><p><UiText text="Find the menu that’s right for you."/></p></div><ul><li><span><UiText text="Base meal"/></span><strong>₹69<span>+</span></strong></li><li><span><UiText text="Egg meal"/></span><strong>₹79<span>+</span></strong></li><li><span><UiText text="Paneer meal"/></span><strong>₹89<span>+</span></strong></li><li><span><UiText text="Chicken meal"/></span><strong>₹99<span>+</span></strong></li></ul><small><UiText text="Food price per serving. Delivery and the total are shown in the app."/></small></div></section>
 <FeaturedKitchens/><PilotCatalogSection/><section className="eh-how eh-container" id="how-it-works" aria-labelledby="eh-how-title"><span className="eh-eyebrow"><UiText text="Less planning. More living."/></span><h2 id="eh-how-title"><UiText text="Your next meal, made simple."/></h2><div className="eh-step-grid"><article><span aria-hidden="true"><AppIcon name="home"/></span><h3><UiText text="Find your comfort."/></h3><p><UiText text="Discover the mothers cooking near you and explore their available menus."/></p></article><article><span aria-hidden="true"><AppIcon name="menu"/></span><h3><UiText text="Make it your routine."/></h3><p><UiText text="Choose a one-time meal or reserve 3–7 days from your favourite kitchen."/></p></article><article><span aria-hidden="true"><AppIcon name="route"/></span><h3><UiText text="Follow it to your door."/></h3><p><UiText text="Check preparation, pickup and delivery updates in your app."/></p></article></div></section>
 <AppDownloadSection/>

 <section className="eh-container scoofoo-public-entry scoofoo-poster-entry"><Image src="/assets/scoofoo-school-poster-v2.webp" alt="" fill sizes="(max-width:700px) 100vw, 1100px"/><div className="scoofoo-poster-copy"><h2><UiText text="School tiffins with ScooFoo"/></h2><p><UiText text="Home-packed tiffins, collected from you and handed to school reception before lunch."/></p></div><ScoofooEntry/></section>
 </main>;}
