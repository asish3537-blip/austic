import {ScoofooWordmark} from "@/components/scoofoo-wordmark";
import {HeroFoodVideo} from "@/components/hero-food-video";
import { UiText } from "@/components/ui-language";
import Link from "next/link";
export function ScoofooPromo({compact=false,book=false}:{compact?:boolean;book?:boolean}){
 return <section className={"sf-promo"+(compact?" sf-promo-compact":"")+(book?" sf-video-hero":"")} aria-label="ScooFoo school tiffins">{book&&<HeroFoodVideo service="school"/>}<div className="sf-promo-copy"><ScoofooWordmark/><h2><UiText text="Your cooking."/><br/><UiText text="Their school lunch."/></h2><p><UiText text="Home-packed tiffins, collected from you and handed to school reception before lunch."/></p><Link className="sf-button" href={book?"/school-tiffins":"/scoofoo"}><UiText text={book?"Request school pickup":"Explore school tiffins"}/> <span aria-hidden="true">↗</span></Link></div><div className="sf-promo-art" aria-hidden="true"><span className="sf-clock">12:00<small><UiText text="at reception"/></small></span><span className="sf-lunchbox">▰<i>♡</i></span><span className="sf-school">⌂<small><UiText text="School"/></small></span><b><UiText text="Home → Reception → Lunch"/></b></div></section>;
}
