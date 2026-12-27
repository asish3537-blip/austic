"use client";
import {MarketSlides} from "./market-highlights";
import {CouponShelf,useOfferWords,type CouponCard} from "./coupon-shelf";
import Link from "next/link";
import {useEffect} from "react";
import {emailCurrentCampaign} from "@/lib/campaign-email";
import {highlightPriority,type HighlightKitchen,type HighlightOrder,type HighlightNotice} from "@/lib/customer-home-highlights";
import {kitchenMenuDate,kitchenMoney} from "@/lib/customer-kitchen-types";
import {useUiLanguage,UiText} from "./ui-language";
import {OrderGreeting} from "./order-greeting";
import {CustomerOrderTime} from "./customer-order-time";
import {CustomerPaySummary} from "./customer-pay-summary";

export function OfferHero({offer,extra,kitchen,newKitchen,order,notice,hasPin,available,mode,greeting}:{greeting?:{text:string;name:string};kitchen:HighlightKitchen|null;newKitchen:HighlightKitchen|null;order:HighlightOrder|null;notice:HighlightNotice|null;hasPin:boolean;available:boolean;mode:string;offer:{id:string;headline:string;text:string}|null;extra:CouponCard[]|null}){
 useEffect(()=>{if(!offer?.id)return;
  const send=()=>{if(document.visibilityState==="visible")void emailCurrentCampaign(offer.id).catch(()=>{})};
  send();document.addEventListener("visibilitychange",send);
  return ()=>document.removeEventListener("visibilitychange",send);
 },[offer?.id]);
 const w=useOfferWords(),{locale}=useUiLanguage();
 const first=offer?.id==="";
 const priority=highlightPriority({order,hasPin,offer,notice,newKitchen});
 const browseHref="/customer/dashboard?mode="+(mode==="once"?"once":mode==="subscription"?"subscription":"all")+"#customer-discover";
 const offerCard=offer&&<section className="live-meal-offer pk-offer"><h2>{first?w("Free first delivery","पहली डिलीवरी मुफ़्त","ପ୍ରଥମ ଡେଲିଭରି ମାଗଣା"):offer.headline}</h2><p>{first?w("First eligible delivery only. Later plan days may cost extra.","सिर्फ़ पहली पात्र डिलीवरी मुफ़्त है।","କେବଳ ପ୍ରଥମ ଯୋଗ୍ୟ ଡେଲିଭରି ମାଗଣା।"):offer.text}</p><Link href={browseHref}><UiText text="Explore meals"/> →</Link></section>;
 const browseCard=<section className="live-meal-offer pk-plan"><h2>{w("Meals close to home","घर के पास का खाना","ଘର ପାଖର ଖାଦ୍ୟ")}</h2><p>{w("Choose one meal or plan your week.","एक भोजन या साप्ताहिक योजना चुनें।","ଗୋଟିଏ ଭୋଜନ ବା ସାପ୍ତାହିକ ପ୍ଲାନ୍ ବାଛନ୍ତୁ।")}</p><Link href={browseHref}><UiText text="Explore kitchens"/> →</Link></section>;
 const kitchenCard=(k:HighlightKitchen,title:string)=><section className="live-meal-offer pk-plan"><span className="pk-slide-label">{title}</span><h2>{k.name}</h2><p><UiText text={k.meal.name}/> · {kitchenMoney(k.meal.price)} · {kitchenMenuDate(k.meal.serviceDate,locale)}</p><Link href={"/customer/kitchens/"+encodeURIComponent(k.id)}><UiText text="View menu"/> →</Link></section>;
 const addressCard=<section className="live-meal-offer pk-address"><h2>{w("Set your delivery address","अपना डिलीवरी पता सेट करें","ଡେଲିଭରି ଠିକଣା ଦିଅନ୍ତୁ")}</h2><p>{w("See kitchens and meals available near you.","अपने पास उपलब्ध रसोई और भोजन देखें।","ନିକଟସ୍ଥ ରୋଷେଇଘର ଓ ଭୋଜନ ଦେଖନ୍ତୁ।")}</p><Link href="/account/settings#delivery-address"><UiText text="Set delivery address"/> →</Link></section>;
 const orderCard=order&&<section className="live-meal-offer pk-order"><span className="pk-slide-label">{w("Your active order","आपका चालू ऑर्डर","ଆପଣଙ୍କ ସକ୍ରିୟ ଅର୍ଡର")}</span><h2>{order.items.map(item=>(item.quantity>1?item.quantity+" × ":"")+item.mealName).join(", ")||order.kitchenName}</h2><p>{order.kitchenName}</p><div className="pk-order-detail"><OrderGreeting status={order.status}/><CustomerOrderTime scheduledFor={order.scheduledFor}/></div><Link href={order.href}><UiText text={order.paymentDue?"Pay & track":"Track order"}/> →</Link></section>;
 const recommended=kitchen?kitchenCard(kitchen,kitchen.isFavorite?w("From your favourites","आपकी पसंदीदा रसोई","ଆପଣଙ୍କ ପସନ୍ଦର ରୋଷେଇଘର"):kitchen.fresh?w("New nearby","पास में नया","ପାଖରେ ନୂଆ"):w("Nearby for you","आपके पास","ଆପଣଙ୍କ ପାଖରେ")):!hasPin?browseCard:<section className="live-meal-offer pk-plan"><h2>{available?w("Explore nearby kitchens","पास की रसोई देखें","ନିକଟସ୍ଥ ରୋଷେଇଘର ଦେଖନ୍ତୁ"):w("Kitchen availability","रसोई उपलब्धता","ରୋଷେଇଘର ଉପଲବ୍ଧତା")}</h2><p>{available?w("Check menus and delivery dates before ordering.","ऑर्डर से पहले मेनू और तारीख देखें।","ଅର୍ଡର ପୂର୍ବରୁ ମେନୁ ଓ ତାରିଖ ଦେଖନ୍ତୁ।"):w("Availability could not load. Try again.","उपलब्धता लोड नहीं हुई। फिर कोशिश करें।","ଉପଲବ୍ଧତା ଲୋଡ୍ ହେଲା ନାହିଁ। ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।")}</p><Link href={browseHref}><UiText text="Explore kitchens"/> →</Link></section>;
 const noticeCard=notice&&<section className="live-meal-offer pk-notice"><span className="pk-slide-label">{w("Latest update","नया अपडेट","ନୂଆ ଅପଡେଟ୍")} · {new Date(notice.createdAt).toLocaleDateString(locale,{day:"numeric",month:"short",timeZone:"Asia/Kolkata"})}</span><h2><UiText text={notice.title}/></h2><Link href="/notifications"><UiText text="View notifications"/> →</Link></section>;
 const storeCard=<section className="live-meal-offer pk-pantry"><h2><UiText text="Paustik Pantry"/></h2><p><UiText text="Pickles, snacks & packaged foods"/></p><Link href="/customer/marketplace"><UiText text="Browse products"/> →</Link></section>;
 const walletCard=<section className="live-meal-offer pk-wallet-slide"><CustomerPaySummary/>
  <details className="voucher-drawer"><summary>{w("View coupons & vouchers","कूपन और वाउचर देखें","କୁପନ୍ ଓ ଭାଉଚର୍ ଦେଖନ୍ତୁ")}{!!extra?.length&&<b>{extra.length}</b>}</summary>
 {first&&<p>{w("First delivery saving is automatic.","पहली डिलीवरी की छूट अपने आप लगती है।","ପ୍ରଥମ ଡେଲିଭରି ଛାଡ଼ ସ୍ୱୟଂଚାଳିତ।")}</p>}
 {offer?.id&&<p>{offer.text}</p>}
 <CouponShelf items={extra}/>
 </details>
 </section>;
 return <div className="meal-promos">
 <MarketSlides greeting={greeting&&<><h1><UiText text={greeting.text} values={{name:greeting.name}}/></h1><p className="customer-welcome-note">{w("Welcome to your customer space. Order your favourite meals from nearby kitchens.","आपके ग्राहक क्षेत्र में स्वागत है। पास की रसोई से अपना पसंदीदा खाना मंगाएँ।","ଆପଣଙ୍କ ଗ୍ରାହକ ସ୍ଥାନକୁ ସ୍ୱାଗତ। ନିକଟସ୍ଥ ରୋଷେଇଘରରୁ ଆପଣଙ୍କ ପସନ୍ଦର ଭୋଜନ ଅର୍ଡର କରନ୍ତୁ।")}</p></>} slides={[
  {title:"Paustik Pay",content:walletCard},
  {title:w("For you","आपके लिए","ଆପଣଙ୍କ ପାଇଁ"),content:priority.first==="order"?orderCard:priority.first==="address"?addressCard:recommended},
  ...(priority.first==="order"||priority.first==="address"?[{title:w("Nearby kitchens","पास की रसोई","ନିକଟସ୍ଥ ରୋଷେଇଘର"),content:recommended}]:[]),
  {title:w("Latest","नया","ନୂଆ"),content:priority.latest==="notice"?noticeCard:priority.latest==="offer"?offerCard:priority.latest==="kitchen"&&newKitchen?kitchenCard(newKitchen,w("New nearby","पास में नया","ପାଖରେ ନୂଆ")):storeCard},
   {title:w("Daily meals","आज का खाना","ଦୈନିକ ଭୋଜନ"),content:<section className="live-meal-offer pk-plan"><h2><UiText text="Daily meals"/></h2><p>{w("Choose a meal and delivery time for one day.","एक दिन के लिए खाना और डिलीवरी का समय चुनें।","ଗୋଟିଏ ଦିନ ପାଇଁ ଭୋଜନ ଓ ଡେଲିଭରି ସମୟ ବାଛନ୍ତୁ।")}</p><Link href="/customer/dashboard?mode=once#customer-discover">{w("Browse meals","खाना देखें","ଭୋଜନ ଦେଖନ୍ତୁ")} →</Link></section>},
  {title:w("Weekly meal plans","साप्ताहिक भोजन योजना","ସାପ୍ତାହିକ ଭୋଜନ ଯୋଜନା"),content:<section className="live-meal-offer pk-order"><h2><UiText text="Weekly meal plans"/></h2><p>{w("Pick dates and choose a meal for each day.","तारीखें चुनें और हर दिन का खाना तय करें।","ତାରିଖ ବାଛି ପ୍ରତିଦିନ ପାଇଁ ଭୋଜନ ବାଛନ୍ତୁ।")}</p><Link href="/customer/dashboard?mode=subscription#customer-discover">{w("Plan my week","योजना बनाएं","ଯୋଜନା କରନ୍ତୁ")} →</Link></section>},
 ]}/>
</div>;
}
