"use client";
import {AsapWordmark} from "./asap-delivery-brand";
import {ScoofooWordmark} from "./scoofoo-wordmark";
import {CustomerUpdateStrip} from "./customer-update-strip";
import {MarketSlides} from "./market-highlights";
import {useOfferWords} from "./coupon-shelf";
import Link from "next/link";
import {useEffect} from "react";
import {emailCurrentCampaign} from "@/lib/campaign-email";
import {type HighlightKitchen,type HighlightOrder,type HighlightNotice,type HighlightBooking} from "@/lib/customer-home-highlights";
import {mealDisplaySubtotal} from "@/lib/meal-delivery-display";
import {kitchenMenuDate,kitchenMoney} from "@/lib/customer-kitchen-types";
import {useUiLanguage,UiText} from "./ui-language";
import {OrderGreeting} from "./order-greeting";
import {CustomerOrderTime} from "./customer-order-time";

/** Existing destinations and translated accessible action names stay unchanged.
 *  The visual arrow and stretched hit area replace a separate text-button row. */
function HeroAction({href,label}:{href:string;label:string}){
 return <Link className="pk-hero-action" href={href}><span className="visually-hidden"><UiText text={label}/></span><span aria-hidden="true">→</span></Link>;
}

export function OfferHero({offer,kitchen,newKitchen,order,notice,hasPin,available,mode,greeting,kitchenCount=0,postcodeCoverage=false,sharedBackdrop=false,orderUpdates=[],bookingUpdates=[],today}:{bookingUpdates?:readonly HighlightBooking[];orderUpdates?:readonly HighlightOrder[];today?:string;kitchenCount?:number;postcodeCoverage?:boolean;sharedBackdrop?:boolean;greeting?:{text:string;name:string};kitchen:HighlightKitchen|null;newKitchen:HighlightKitchen|null;order:HighlightOrder|null;notice:HighlightNotice|null;hasPin:boolean;available:boolean;mode:string;offer:{id:string;headline:string;text:string}|null}){
 useEffect(()=>{if(!offer?.id)return;
  const send=()=>{if(document.visibilityState==="visible")void emailCurrentCampaign(offer.id).catch(()=>{})};
  send();document.addEventListener("visibilitychange",send);
  return ()=>document.removeEventListener("visibilitychange",send);
 },[offer?.id]);
 const w=useOfferWords(),{locale,t}=useUiLanguage();
 const first=offer?.id==="";
 const nearbyText=t(postcodeCoverage?"Kitchens near your postcode":kitchenCount===1?"1 kitchen available":"{count} kitchens available",{count:kitchenCount});
 const browseHref="/customer/dashboard?mode="+(mode==="once"?"once":mode==="subscription"?"subscription":"all")+"#customer-discover";
 const offerCard=offer&&<section className="live-meal-offer pk-offer"><h2>{first?w("Free first delivery","पहली डिलीवरी मुफ़्त","ପ୍ରଥମ ଡେଲିଭରି ମାଗଣା"):offer.headline}</h2><div className="pk-hero-inline"><p>{first?w("First eligible delivery only. Later plan days may cost extra.","सिर्फ़ पहली पात्र डिलीवरी मुफ़्त है।","କେବଳ ପ୍ରଥମ ଯୋଗ୍ୟ ଡେଲିଭରି ମାଗଣା।"):offer.text}</p><HeroAction href={browseHref} label="Explore meals"/></div></section>;
 const browseCard=<section className="live-meal-offer pk-plan"><h2>{w("Meals close to home","घर के पास का खाना","ଘର ପାଖର ଖାଦ୍ୟ")}</h2><div className="pk-hero-inline"><p>{w("Choose one meal or plan your week.","एक भोजन या साप्ताहिक योजना चुनें।","ଗୋଟିଏ ଭୋଜନ ବା ସାପ୍ତାହିକ ପ୍ଲାନ୍ ବାଛନ୍ତୁ।")}</p><HeroAction href={browseHref} label="Explore kitchens"/></div></section>;
 const kitchenCard=(k:HighlightKitchen,title:string)=><section className="live-meal-offer pk-plan"><span className="pk-slide-label">{title}</span><h2>{k.name}</h2><p><UiText text={k.meal.name}/> · {kitchenMoney(mealDisplaySubtotal(k.meal.price,k.meal.deliveryContribution))} · {kitchenMenuDate(k.meal.serviceDate,locale)}</p><div className="pk-hero-inline">{(hasPin||postcodeCoverage)&&available&&kitchenCount>0&&<span>{nearbyText}</span>}<HeroAction href={"/customer/kitchens/"+encodeURIComponent(k.id)} label="View menu"/></div></section>;
 const addressCard=<section className="live-meal-offer pk-address"><h2>{w("Set your delivery address","अपना डिलीवरी पता सेट करें","ଡେଲିଭରି ଠିକଣା ଦିଅନ୍ତୁ")}</h2><div className="pk-hero-inline"><p>{w("See kitchens and meals available near you.","अपने पास उपलब्ध रसोई और भोजन देखें।","ନିକଟସ୍ଥ ରୋଷେଇଘର ଓ ଭୋଜନ ଦେଖନ୍ତୁ।")}</p><HeroAction href="/account/settings#delivery-address" label="Set delivery address"/></div></section>;
 const orderCard=order&&<section className="live-meal-offer pk-order"><span className="pk-slide-label">{w("Your active order","आपका चालू ऑर्डर","ଆପଣଙ୍କ ସକ୍ରିୟ ଅର୍ଡର")}</span><h2>{order.items.map(item=>(item.quantity>1?item.quantity+" × ":"")+item.mealName).join(", ")||order.kitchenName}</h2><p>{order.kitchenName}</p><div className="pk-hero-inline"><div className="pk-order-detail"><OrderGreeting status={order.status}/><CustomerOrderTime scheduledFor={order.scheduledFor}/></div><HeroAction href={order.href} label={order.paymentDue?"Pay & track":"Track order"}/></div></section>;
 const recommended=kitchen?kitchenCard(kitchen,kitchen.isFavorite?w("From your favourites","आपकी पसंदीदा रसोई","ଆପଣଙ୍କ ପସନ୍ଦର ରୋଷେଇଘର"):kitchen.fresh?w("New nearby","पास में नया","ପାଖରେ ନୂଆ"):w("Nearby for you","आपके पास","ଆପଣଙ୍କ ପାଖରେ")):!hasPin?browseCard:<section className="live-meal-offer pk-plan"><h2>{available?w("Explore nearby kitchens","पास की रसोई देखें","ନିକଟସ୍ଥ ରୋଷେଇଘର ଦେଖନ୍ତୁ"):w("Kitchen availability","रसोई उपलब्धता","ରୋଷେଇଘର ଉପଲବ୍ଧତା")}</h2><div className="pk-hero-inline"><p>{available?w("Check menus and delivery dates before ordering.","ऑर्डर से पहले मेनू और तारीख देखें।","ଅର୍ଡର ପୂର୍ବରୁ ମେନୁ ଓ ତାରିଖ ଦେଖନ୍ତୁ।"):w("Availability could not load. Try again.","उपलब्धता लोड नहीं हुई। फिर कोशिश करें।","ଉପଲବ୍ଧତା ଲୋଡ୍ ହେଲା ନାହିଁ। ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।")}</p><HeroAction href={browseHref} label="Explore kitchens"/></div></section>;
 const noticeCard=notice&&<section className="live-meal-offer pk-notice"><h2><UiText text={notice.title}/></h2><div className="pk-hero-inline"><span>{w("Latest update","नया अपडेट","ନୂଆ ଅପଡେଟ୍")} · {new Date(notice.createdAt).toLocaleDateString(locale,{day:"numeric",month:"short",timeZone:"Asia/Kolkata"})}</span><HeroAction href="/notifications" label="View notifications"/></div></section>;
 const dailyCard=<section className="live-meal-offer pk-plan"><h2>{w("Order a meal for today","आज का भोजन मँगाएँ","ଆଜିର ଭୋଜନ ମଗାନ୍ତୁ")}</h2><div className="pk-hero-inline"><p>{w("Choose breakfast, lunch or dinner. Confirm time and price at checkout.","नाश्ता, दोपहर या रात का खाना चुनें। चेकआउट पर समय व कीमत देखें।","ଜଳଖିଆ, ମଧ୍ୟାହ୍ନ ବା ରାତ୍ରି ଭୋଜନ ବାଛନ୍ତୁ। ଚେକଆଉଟରେ ସମୟ ଓ ମୂଲ୍ୟ ଦେଖନ୍ତୁ।")}</p><HeroAction href="/customer/dashboard?mode=once#customer-meal-results" label="Order for today"/></div></section>;
 const weeklyCard=<section className="live-meal-offer pk-plan"><h2>{w("Plan meals for your week","सप्ताह के लिए भोजन तय करें","ସପ୍ତାହ ପାଇଁ ଭୋଜନ ବାଛନ୍ତୁ")}</h2><div className="pk-hero-inline"><p>{w("Choose 3, 5 or 7 available days. Confirm the full price before ordering.","3, 5 या 7 उपलब्ध दिन चुनें। ऑर्डर से पहले कुल कीमत देखें।","୩, ୫ ବା ୭ ଉପଲବ୍ଧ ଦିନ ବାଛନ୍ତୁ। ଅର୍ଡର ପୂର୍ବରୁ ମୋଟ ମୂଲ୍ୟ ଦେଖନ୍ତୁ।")}</p><HeroAction href="/customer/dashboard?mode=subscription#customer-meal-results" label="Meal subscription"/></div></section>;
 const deliveryCard=<section className="live-meal-offer pk-plan"><h2>ASAP Delivery</h2><div className="pk-hero-inline"><p>{w("Track your meal delivery in Orders, or send a tiffin or small parcel.","ऑर्डर में भोजन की डिलीवरी देखें या टिफिन व छोटा पार्सल भेजें।","ଅର୍ଡରରେ ଭୋଜନ ଡେଲିଭରି ଦେଖନ୍ତୁ ବା ଟିଫିନ୍ ଓ ଛୋଟ ପାର୍ସଲ୍ ପଠାନ୍ତୁ।")}</p><HeroAction href="/asap" label="ASAP Delivery"/></div></section>;
 const welcome=<section className="live-meal-offer pk-home-welcome"><h1>{greeting?<UiText text={greeting.text} values={{name:greeting.name}}/>:<UiText text="Welcome to Paustik"/>}</h1><p>{w("Welcome to Paustik. Home-cooked meals nearby.","पौष्टिक में स्वागत है। पास का घर का खाना।","ପୌଷ୍ଟିକକୁ ସ୍ୱାଗତ। ପାଖର ଘରୋଇ ଭୋଜନ।")}</p>{first&&<p className="pk-hero-first-offer"><strong>{w("Free first delivery","पहली डिलीवरी मुफ़्त","ପ୍ରଥମ ଡେଲିଭରି ମାଗଣା")}</strong> · {w("First eligible delivery only; later plan days may cost extra.","केवल पहली पात्र डिलीवरी; बाद की डिलीवरी पर शुल्क हो सकता है।","କେବଳ ପ୍ରଥମ ଯୋଗ୍ୟ ଡେଲିଭରି; ପର ଦିନରେ ଶୁଳ୍କ ହୋଇପାରେ।")}</p>}<div className="pk-hero-inline">{(hasPin||postcodeCoverage)&&available&&kitchenCount>0&&<span>{nearbyText}</span>}<HeroAction href="#customer-discover-filters" label="Explore meals"/></div></section>;
 const deliveryVoucher=<section className="live-meal-offer pk-offer"><span className="pk-slide-label">{w("Automatic delivery vouchers","स्वचालित डिलीवरी वाउचर","ସ୍ୱୟଂଚାଳିତ ଡେଲିଭରି ଭାଉଚର")}</span><h2>{w("Up to 50% off delivery","डिलीवरी पर 50% तक छूट","ଡେଲିଭରିରେ ୫୦% ପର୍ଯ୍ୟନ୍ତ ଛାଡ଼")}</h2><p>{w("20% above ₹300 · 50% above ₹500 food value","₹300 से अधिक पर 20% · ₹500 से अधिक पर 50%","₹300 ରୁ ଅଧିକ 20% · ₹500 ରୁ ଅଧିକ 50%")}</p><div className="pk-hero-inline"><p>{w("Meal plans: delivery up to ₹19/day before discount.","मील प्लान: छूट से पहले अधिकतम ₹19/दिन डिलीवरी।","ଭୋଜନ ପ୍ଲାନ୍: ଛାଡ଼ ପୂର୍ବରୁ ଦିନକୁ ସର୍ବାଧିକ ₹19।")}</p><HeroAction href={browseHref} label="Explore meals"/></div></section>;
 const slides=[
  {title:w("Welcome","स्वागत","ସ୍ୱାଗତ"),content:welcome},
  ...(offer?[{title:w("Offer","ऑफ़र","ଅଫର୍"),content:offerCard}]:[]),
  {title:w("Delivery vouchers","डिलीवरी वाउचर","ଡେଲିଭରି ଭାଉଚର"),content:deliveryVoucher},
  ...(order?[{title:w("Your active order","चालू ऑर्डर","ସକ୍ରିୟ ଅର୍ଡର"),content:orderCard}]:[]),
  ...(!hasPin?[{title:w("Delivery address","डिलीवरी पता","ଡେଲିଭରି ଠିକଣା"),content:addressCard}]:[]),
  ...(kitchen||hasPin?[{title:w("Nearby kitchens","पास की रसोई","ନିକଟସ୍ଥ ରୋଷେଇଘର"),content:recommended}]:[]),
  {title:t("Meal subscription"),content:weeklyCard},
  {title:t("Order for today"),content:dailyCard},
  {title:"ASAP Delivery",content:deliveryCard},
  ...(notice?[{title:w("Latest update","नया अपडेट","ନୂଆ ଅପଡେଟ୍"),content:noticeCard}]:[]),
  ...(newKitchen&&newKitchen.id!==kitchen?.id?[{title:w("New nearby","पास में नया","ପାଖରେ ନୂଆ"),content:kitchenCard(newKitchen,w("New nearby","पास में नया","ପାଖରେ ନୂଆ"))}]:[]),
 ];
 return <div className="meal-promos"><MarketSlides video sharedBackdrop={sharedBackdrop} slides={slides} afterSlides={!sharedBackdrop&&<><div className="pk-hero-services"><Link className="pk-hero-service pk-hero-asap" href="/asap"><AsapWordmark/><small className="pk-hero-service-caption">{t("Home-to-home tiffin delivery")}</small></Link>
    <Link className="pk-hero-service pk-hero-school" href="/scoofoo/app"><ScoofooWordmark compact/><small className="pk-hero-service-caption">{t("Home-to-school tiffin delivery")}</small></Link>
   </div><CustomerUpdateStrip today={today} offer={offer} orders={orderUpdates} bookings={bookingUpdates}/></>}/></div>;
}
