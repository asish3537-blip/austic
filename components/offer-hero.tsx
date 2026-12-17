"use client";
import {MarketSlides} from "./market-highlights";
import {CouponShelf,useCouponTitle,useOfferWords,type CouponCard} from "./coupon-shelf";
import Link from "next/link";
import {useEffect} from "react";
import {emailCurrentCampaign} from "@/lib/campaign-email";
export function OfferHero({offer,extra,kitchen}:{kitchen:{name:string;id:string;fresh:boolean}|null;offer:{id:string;headline:string;text:string}|null;extra:CouponCard[]|null}){
 useEffect(()=>{if(!offer?.id)return;
  const send=()=>{if(document.visibilityState==="visible")void emailCurrentCampaign(offer.id).catch(()=>{})};
  send();document.addEventListener("visibilitychange",send);
  return ()=>document.removeEventListener("visibilitychange",send);
 },[offer?.id]);
 const w=useOfferWords(),title=useCouponTitle();
 const first=offer?.id==="",top=extra?.find(o=>o.kind.startsWith("DELIVERY_"))??extra?.[0];
 const headline=first?w("Free first delivery","पहली डिलीवरी मुफ़्त","ପ୍ରଥମ ଡେଲିଭରି ମାଗଣା"):top?title(top):w("Meals close to home","घर के पास का खाना","ଘର ପାଖର ଖାଦ୍ୟ");
 return <div className="meal-promos">
 <MarketSlides><section className="live-meal-offer">
 <h2>{headline}</h2>
 <p>{first?w("First eligible delivery only. Later plan days may cost extra.","सिर्फ़ पहली पात्र डिलीवरी मुफ़्त है।","କେବଳ ପ୍ରଥମ ଯୋଗ୍ୟ ଡେଲିଭରି ମାଗଣା।"):top?<><strong>{top.code}</strong> · {w("Up to","अधिकतम","ସର୍ବାଧିକ")} ₹{top.cap}{top.minimum>0&&<> · {w("Min.","न्यूनतम","ସର୍ବନିମ୍ନ")} ₹{top.minimum}</>}</>:w("One meal or a weekly plan","एक बार या साप्ताहिक प्लान","ଗୋଟିଏ ଭୋଜନ ବା ସାପ୍ତାହିକ ପ୍ଲାନ୍")}</p>
 {kitchen?<Link href={"/customer/kitchens/"+kitchen.id}><span>{kitchen.fresh?w("New nearby","पास में नया","ପାଖରେ ନୂଆ"):w("Nearby","पास में","ପାଖରେ")} · {kitchen.name} →</span></Link>:<a href="#customer-discover">{w("See kitchens","रसोई देखें","ରୋଷେଇଘର ଦେଖନ୍ତୁ")} →</a>}
 </section></MarketSlides>
 <details className="voucher-drawer"><summary>{w("View coupons & vouchers","कूपन और वाउचर देखें","କୁପନ୍ ଓ ଭାଉଚର୍ ଦେଖନ୍ତୁ")}{!!extra?.length&&<b>{extra.length}</b>}</summary>
 {first&&<p>{w("First delivery saving is automatic.","पहली डिलीवरी की छूट अपने आप लगती है।","ପ୍ରଥମ ଡେଲିଭରି ଛାଡ଼ ସ୍ୱୟଂଚାଳିତ।")}</p>}
 <CouponShelf items={extra}/>
 </details></div>;
}
