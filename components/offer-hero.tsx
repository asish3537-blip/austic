"use client";
import {useEffect} from "react";
import {emailCurrentCampaign} from "@/lib/campaign-email";
export function OfferHero({offer,extra}:{offer:{id:string;headline:string;text:string}|null;extra:string[]}){
 useEffect(()=>{if(!offer?.id)return;
  const send=()=>{if(document.visibilityState==="visible")void emailCurrentCampaign(offer.id).catch(()=>{})};
  send();document.addEventListener("visibilitychange",send);
  return ()=>document.removeEventListener("visibilitychange",send);
 },[offer?.id]);
 if(!offer&&!extra.length)return <section className="live-meal-offer everyday-hero"><h2>What’s cooking nearby?</h2><p>Find your next home-style meal.</p><a href="#customer-discover">See kitchens →</a></section>;
 return <section className="live-meal-offer"><h2>{offer?.headline??"Offers near you"}</h2><p>{offer?.text??extra[0]}</p>{extra.length>(offer?0:1)&&<details><summary>More offers</summary>{extra.slice(offer?0:1).map(o=><p key={o}>{o}</p>)}</details>}<a href="#customer-discover">Explore meals →</a></section>;
}