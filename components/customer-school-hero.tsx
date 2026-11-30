import {HeroFoodVideo} from "@/components/hero-food-video";
import {ScoofooWordmark} from "@/components/scoofoo-wordmark";
import Link from "next/link";
import {UiText} from "@/components/ui-language";
export function CustomerSchoolHero(){
 return <section className="customer-school-hero" aria-label="ScooFoo school tiffins"><HeroFoodVideo service="school"/><div className="school-hero-content"><ScoofooWordmark/><h2><UiText text="Your cooking."/><br/><UiText text="Their school lunch."/></h2><p><UiText text="Pack at home. Follow pickup and school reception handover."/></p><Link className="button" href="/school-tiffins"><UiText text="Explore ScooFoo"/> <span aria-hidden="true">↗</span></Link></div></section>;
}
