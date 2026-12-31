"use client";
import Link from "next/link";
import type {ReactNode} from "react";
import {KitchenDietMarks} from "./kitchen-diet-marks";
import {AppIcon} from "./app-icon";
import {HomeCarousel} from "./home-carousel";
import {useUiLanguage} from "./ui-language";
import {mealIllustration} from "@/lib/meal-illustration";
import {kitchenMoney,kitchenMenuDate,type CustomerKitchen,type KitchenMeal} from "@/lib/customer-kitchen-types";
import {mealDisplaySubtotal} from "@/lib/meal-delivery-display";
import {canBrowseOrder} from "@/lib/customer-menu-home";

export type DiscoveryOffer={id:string;headline:string;text:string};
type KitchenRow={kitchen:CustomerKitchen;meal:KitchenMeal};

/** Only show kitchens matching the catalogue filters and current delivery gate.
 * This is a browsing recommendation, not a new eligibility or pricing rule. */
export function nearbyKitchenRecommendations(rows:KitchenRow[],hasPin:boolean,preferFavorites:boolean){
 const unique=new Map<string,KitchenRow>();
 for(const row of rows)if(canBrowseOrder(row.kitchen,hasPin)&&row.meal.menuId&&row.meal.servings>0&&!unique.has(row.kitchen.id))unique.set(row.kitchen.id,row);
 const result=[...unique.values()];
 return preferFavorites?result.sort((a,b)=>Number(Boolean(b.kitchen.isFavorite))-Number(Boolean(a.kitchen.isFavorite))):result;
}

export function CustomerDiscoveryShelf({rows,kitchens,hasPin,offer,updates,showOfferDetails=true}:{rows:KitchenRow[];kitchens?:CustomerKitchen[];hasPin:boolean;offer:DiscoveryOffer|null;updates?:ReactNode;showOfferDetails?:boolean}){
 const {t,locale}=useUiLanguage();
 if(!rows.length)return null;
 const heading=hasPin?"Recommended near you":"Recommended near your postcode";
 const percent=offer?.headline.match(/^(\d+(?:\.\d+)?)% off delivery$/);
 const headline=offer?(offer.id===""?t("Free first delivery"):percent?t("{count}% off delivery",{count:percent[1]}):offer.headline):"";
 return <section className="pk-nearby-kitchens" id="recommended-kitchens" aria-labelledby="home-recommended-title">
  <h2 id="home-recommended-title" className="menu-explore-title">{t(heading)}</h2>
  {updates??(showOfferDetails&&offer&&<details className="pk-recommend-offer">
   <summary><AppIcon name="orders"/><span><strong>{headline}</strong><small>{t("On eligible deliveries")}</small></span><svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"><path d="m5 7 5 5 5-5"/></svg></summary>
   <p>{offer.id===""?t("First eligible delivery only. Later plan days may cost extra."):offer.text}</p>
  </details>)}
  <HomeCarousel id="home-nearby-kitchens" title={heading} count={rows.length} hideHeading>
   {rows.map(({kitchen,meal})=><article className="pk-nearby-kitchen-card" key={kitchen.id}>
    <Link className="pk-nearby-kitchen-link" href={"/customer/kitchens/"+encodeURIComponent(kitchen.id)+"?"+new URLSearchParams(meal.oneTimeOnly?{mode:"once",day:meal.serviceDate}:{mode:"subscription"}).toString()+(meal.oneTimeOnly?"#kitchen-menu":"#kitchen-subscription")}>
     <div className="pk-nearby-photo">
      {/* eslint-disable-next-line @next/next/no-img-element -- Existing, locally bundled, diet-matched catalog illustration. */}
      <img src={mealIllustration(meal)} width={540} height={270} loading="lazy" alt=""/>
      {offer&&<span className="pk-kitchen-offer-tag">{t("Delivery offer · if eligible")}</span>}
      <span className="pk-nearby-photo-note">{t("Illustrative photo")}</span>
     </div>
     <div className="pk-nearby-body">
      <div className="pk-nearby-meta">{Number.isFinite(kitchen.rating)&&kitchen.rating>0?<span className="pk-nearby-rating" aria-label={t("Rating")+" "+kitchen.rating.toFixed(1)}><span aria-hidden="true">★</span> {kitchen.rating.toFixed(1)}</span>:<span className="pk-nearby-unrated">{t("Not rated yet")}</span>}<span className="pk-nearby-badges"><KitchenDietMarks meals={kitchens?.find(k=>k.id===kitchen.id)?.meals??kitchen.meals}/>{kitchen.isFavorite&&<span className="pk-nearby-favorite" aria-label={t("Favourite kitchen")}>♥</span>}</span></div>
      <h3>{kitchen.name}</h3>
      <small className="pk-nearby-place">{[kitchen.locality||kitchen.city,hasPin&&kitchen.distanceKm!=null&&Number.isFinite(kitchen.distanceKm)?"~"+kitchen.distanceKm+" km":""].filter(Boolean).join(" · ")}</small>
      <div className="pk-nearby-next"><span>{t("Next meal")}: {kitchenMenuDate(meal.serviceDate,locale)} · {meal.deliveryTime} IST</span><strong>{kitchenMoney(mealDisplaySubtotal(meal.price,meal.deliveryContribution))} <small>{t("per serving")}</small></strong></div>
      <span className="pk-nearby-action">{t("View menu")} <span aria-hidden="true">→</span></span>
     </div>
    </Link>
   </article>)}
  </HomeCarousel>
  {!hasPin&&<p className="menu-location-description">{t("Meals near your postcode. Confirm your map pin at checkout.")}</p>}
 </section>;
}

export function EarnWithPaustik(){
 const {t}=useUiLanguage();
 return <section id="earn-with-paustik" className="pk-earn-with-paustik" aria-labelledby="pk-earn-title">
  <h2 className="menu-explore-title" id="pk-earn-title">{t("Earn with Paustik")}</h2>
  <div className="pk-earn-grid">
   <Link className="pk-earn-card pk-earn-mother" href="/account/workspaces?apply=MOTHER">
    <span className="pk-earn-icon"><AppIcon name="meal"/></span><span className="pk-earn-copy"><strong>{t("Join Mother Kitchens")}</strong><small>{t("Cook from home")}</small></span><span aria-hidden="true" className="pk-earn-arrow">→</span>
   </Link>
   <Link className="pk-earn-card pk-earn-rider" href="/account/workspaces?apply=DELIVERY_AGENT">
    <span className="pk-earn-icon"><AppIcon name="jobs"/></span><span className="pk-earn-copy"><strong>{t("Join ASAP Delivery")}</strong><small>{t("Deliver in your neighbourhood")}</small></span><span aria-hidden="true" className="pk-earn-arrow">→</span>
   </Link>
  </div>
 </section>;
}
