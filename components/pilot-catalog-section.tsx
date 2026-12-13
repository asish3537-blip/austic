import Image from "next/image";
import Link from "next/link";
import {UiText} from "@/components/ui-language";
import {PILOT_KITCHENS,publicPilotEnabled} from "@/lib/pilot-catalog";
export function PilotCatalogSection({compact=false}:{compact?:boolean}={}){
 if(!publicPilotEnabled())return null;
 const catalog=<section className="pilot-catalog-section eh-container" aria-labelledby="pilot-catalog-heading">
  <header><h2 id="pilot-catalog-heading"><UiText text="Explore practice kitchens"/></h2><p><UiText text="Practice kitchens only. No money is taken and no food is delivered."/></p></header>
  <div className="pilot-kitchen-grid practice-preview-grid">{PILOT_KITCHENS.slice(0,2).map(k=><article key={k.id}>
   <Link className="pilot-kitchen-photo" href={"/pilot?kitchen="+k.id}><Image src={k.image} alt="Illustrative meal photograph" fill sizes="(max-width:700px) 45vw,240px"/><span><UiText text="Practice kitchen"/></span></Link>
   <div><h3>{k.area} · <UiText text="Practice kitchen"/></h3><p>Bhubaneswar · <UiText text="Illustrative menu"/></p><small><UiText text={k.meals[0].name}/> · ₹{k.meals[0].price}</small><Link className="pilot-card-action" href={"/pilot?kitchen="+k.id}><UiText text="View practice menu"/> →</Link></div>
  </article>)}</div><details className="practice-more"><summary><UiText text="Show more practice kitchens"/> ↓</summary><div className="pilot-kitchen-grid practice-preview-grid">{PILOT_KITCHENS.slice(2,5).map(k=><article key={k.id}>
   <Link className="pilot-kitchen-photo" href={"/pilot?kitchen="+k.id}><Image src={k.image} alt="Illustrative meal photograph" fill sizes="(max-width:700px) 45vw,240px"/><span><UiText text="Practice kitchen"/></span></Link>
   <div><h3>{k.area} · <UiText text="Practice kitchen"/></h3><p>Bhubaneswar · <UiText text="Illustrative menu"/></p><small><UiText text={k.meals[0].name}/> · ₹{k.meals[0].price}</small><Link className="pilot-card-action" href={"/pilot?kitchen="+k.id}><UiText text="View practice menu"/> →</Link></div>
  </article>)}</div></details><Link className="pilot-card-action pilot-view-all" href="/pilot"><UiText text="See all practice kitchens"/> →</Link><p className="pilot-catalog-note"><UiText text="These are examples, not verified businesses, reviews or food offers. Actual kitchens are listed separately."/> <a href="/assets/pilot-photo-credits.json" target="_blank" rel="noopener noreferrer"><UiText text="Photo credits"/></a></p>
 </section>;
 return compact?<details className="customer-practice-drawer"><summary><UiText text="Explore practice kitchens"/></summary>{catalog}</details>:catalog;
}
