"use client";
import {MarketSlides} from "./market-highlights";
import {useOfferWords} from "./coupon-shelf";
import Link from "next/link";
import {useEffect} from "react";
import {emailCurrentCampaign} from "@/lib/campaign-email";
import {type HighlightKitchen,type HighlightOrder,type HighlightNotice} from "@/lib/customer-home-highlights";
import {mealDisplaySubtotal} from "@/lib/meal-delivery-display";
import {kitchenMenuDate,kitchenMoney} from "@/lib/customer-kitchen-types";
import {useUiLanguage,UiText} from "./ui-language";
import {OrderGreeting} from "./order-greeting";
import {CustomerOrderTime} from "./customer-order-time";

export function OfferHero({offer,kitchen,newKitchen,order,notice,hasPin,available,mode,greeting,kitchenCount=0,postcodeCoverage=false}:{kitchenCount?:number;postcodeCoverage?:boolean;greeting?:{text:string;name:string};kitchen:HighlightKitchen|null;newKitchen:HighlightKitchen|null;order:HighlightOrder|null;notice:HighlightNotice|null;hasPin:boolean;available:boolean;mode:string;offer:{id:string;headline:string;text:string}|null}){
 useEffect(()=>{if(!offer?.id)return;
  const send=()=>{if(document.visibilityState==="visible")void emailCurrentCampaign(offer.id).catch(()=>{})};
  send();document.addEventListener("visibilitychange",send);
  return ()=>document.removeEventListener("visibilitychange",send);
 },[offer?.id]);
 const w=useOfferWords(),{locale,t}=useUiLanguage();
 const first=offer?.id==="";
 const nearbyText=t(postcodeCoverage?"Kitchens near your postcode":kitchenCount===1?"1 kitchen available":"{count} kitchens available",{count:kitchenCount});
 const browseHref="/customer/dashboard?mode="+(mode==="once"?"once":mode==="subscription"?"subscription":"all")+"#customer-discover";
 const offerCard=offer&&<section className="live-meal-offer pk-offer"><h2>{first?w("Free first delivery","पहली डिलीवरी मुफ़्त","ପ୍ରଥମ ଡେଲିଭରି ମାଗଣା"):offer.headline}</h2><p>{first?w("First eligible delivery only. Later plan days may cost extra.","सिर्फ़ पहली पात्र डिलीवरी मुफ़्त है।","କେବଳ ପ୍ରଥମ ଯୋଗ୍ୟ ଡେଲିଭରି ମାଗଣା।"):offer.text}</p><Link href={browseHref}><UiText text="Explore meals"/> →</Link></section>;
 const browseCard=<section className="live-meal-offer pk-plan"><h2>{w("Meals close to home","घर के पास का खाना","ଘର ପାଖର ଖାଦ୍ୟ")}</h2><p>{w("Choose one meal or plan your week.","एक भोजन या साप्ताहिक योजना चुनें।","ଗୋଟିଏ ଭୋଜନ ବା ସାପ୍ତାହିକ ପ୍ଲାନ୍ ବାଛନ୍ତୁ।")}</p><Link href={browseHref}><UiText text="Explore kitchens"/> →</Link></section>;
 const kitchenCard=(k:HighlightKitchen,title:string)=><section className="live-meal-offer pk-plan"><span className="pk-slide-label">{title}</span><h2>{k.name}</h2><p><UiText text={k.meal.name}/> · {kitchenMoney(mealDisplaySubtotal(k.meal.price,k.meal.deliveryContribution))}{!!k.meal.deliveryContribution&&<> · <UiText text="Includes estimated ASAP delivery contribution"/> {kitchenMoney(k.meal.deliveryContribution)}</>} · {kitchenMenuDate(k.meal.serviceDate,locale)}</p>{(hasPin||postcodeCoverage)&&available&&kitchenCount>0&&<p className="pk-hero-context">{nearbyText}</p>}<Link href={"/customer/kitchens/"+encodeURIComponent(k.id)}><UiText text="View menu"/> →</Link></section>;
 const addressCard=<section className="live-meal-offer pk-address"><h2>{w("Set your delivery address","अपना डिलीवरी पता सेट करें","ଡେଲିଭରି ଠିକଣା ଦିଅନ୍ତୁ")}</h2><p>{w("See kitchens and meals available near you.","अपने पास उपलब्ध रसोई और भोजन देखें।","ନିକଟସ୍ଥ ରୋଷେଇଘର ଓ ଭୋଜନ ଦେଖନ୍ତୁ।")}</p><Link href="/account/settings#delivery-address"><UiText text="Set delivery address"/> →</Link></section>;
 const orderCard=order&&<section className="live-meal-offer pk-order"><span className="pk-slide-label">{w("Your active order","आपका चालू ऑर्डर","ଆପଣଙ୍କ ସକ୍ରିୟ ଅର୍ଡର")}</span><h2>{order.items.map(item=>(item.quantity>1?item.quantity+" × ":"")+item.mealName).join(", ")||order.kitchenName}</h2><p>{order.kitchenName}</p><div className="pk-order-detail"><OrderGreeting status={order.status}/><CustomerOrderTime scheduledFor={order.scheduledFor}/></div><Link href={order.href}><UiText text={order.paymentDue?"Pay & track":"Track order"}/> →</Link></section>;
 const recommended=kitchen?kitchenCard(kitchen,kitchen.isFavorite?w("From your favourites","आपकी पसंदीदा रसोई","ଆପଣଙ୍କ ପସନ୍ଦର ରୋଷେଇଘର"):kitchen.fresh?w("New nearby","पास में नया","ପାଖରେ ନୂଆ"):w("Nearby for you","आपके पास","ଆପଣଙ୍କ ପାଖରେ")):!hasPin?browseCard:<section className="live-meal-offer pk-plan"><h2>{available?w("Explore nearby kitchens","पास की रसोई देखें","ନିକଟସ୍ଥ ରୋଷେଇଘର ଦେଖନ୍ତୁ"):w("Kitchen availability","रसोई उपलब्धता","ରୋଷେଇଘର ଉପଲବ୍ଧତା")}</h2><p>{available?w("Check menus and delivery dates before ordering.","ऑर्डर से पहले मेनू और तारीख देखें।","ଅର୍ଡର ପୂର୍ବରୁ ମେନୁ ଓ ତାରିଖ ଦେଖନ୍ତୁ।"):w("Availability could not load. Try again.","उपलब्धता लोड नहीं हुई। फिर कोशिश करें।","ଉପଲବ୍ଧତା ଲୋଡ୍ ହେଲା ନାହିଁ। ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।")}</p><Link href={browseHref}><UiText text="Explore kitchens"/> →</Link></section>;
 const noticeCard=notice&&<section className="live-meal-offer pk-notice"><span className="pk-slide-label">{w("Latest update","नया अपडेट","ନୂଆ ଅପଡେଟ୍")} · {new Date(notice.createdAt).toLocaleDateString(locale,{day:"numeric",month:"short",timeZone:"Asia/Kolkata"})}</span><h2><UiText text={notice.title}/></h2><Link href="/notifications"><UiText text="View notifications"/> →</Link></section>;
 const dailyCard=<section className="live-meal-offer pk-plan"><h2>{w("Order a meal for today","आज का भोजन मँगाएँ","ଆଜିର ଭୋଜନ ମଗାନ୍ତୁ")}</h2><p>{w("Pick a published breakfast, lunch or dinner. Choose servings, add it to your cart and confirm your delivery time and price at checkout.","उपलब्ध नाश्ता, दोपहर या रात का खाना चुनें। मात्रा चुनकर कार्ट में जोड़ें और चेकआउट पर समय व कीमत की पुष्टि करें।","ଉପଲବ୍ଧ ଜଳଖିଆ, ମଧ୍ୟାହ୍ନ ବା ରାତ୍ରି ଭୋଜନ ବାଛନ୍ତୁ। ପରିମାଣ ବାଛି କାର୍ଟରେ ଯୋଡ଼ନ୍ତୁ ଓ ଚେକଆଉଟରେ ସମୟ ଏବଂ ମୂଲ୍ୟ ନିଶ୍ଚିତ କରନ୍ତୁ।")}</p><Link href="/customer/dashboard?mode=once#customer-meal-results"><UiText text="Daily meals"/> →</Link></section>;
 const weeklyCard=<section className="live-meal-offer pk-plan"><h2>{w("Plan meals for your week","सप्ताह के लिए भोजन तय करें","ସପ୍ତାହ ପାଇଁ ଭୋଜନ ବାଛନ୍ତୁ")}</h2><p>{w("Choose 3, 5 or 7 available days with a Mother Kitchen. Select meals for each date and see the full price before you confirm.","एक मदर किचन से 3, 5 या 7 उपलब्ध दिन चुनें। हर तारीख का भोजन चुनें और पुष्टि से पहले कुल कीमत देखें।","ଗୋଟିଏ ମା’ଙ୍କ ରୋଷେଇଘରରୁ ୩, ୫ ବା ୭ ଉପଲବ୍ଧ ଦିନ ବାଛନ୍ତୁ। ପ୍ରତ୍ୟେକ ତାରିଖର ଭୋଜନ ବାଛି ନିଶ୍ଚିତ କରିବା ପୂର୍ବରୁ ମୋଟ ମୂଲ୍ୟ ଦେଖନ୍ତୁ।")}</p><Link href="/customer/dashboard?mode=subscription#customer-meal-results"><UiText text="Weekly meal plans"/> →</Link></section>;
 const deliveryCard=<section className="live-meal-offer pk-plan"><h2>ASAP Delivery</h2><p>{w("A nearby delivery partner collects your packed meal from the kitchen and brings it to your address. Follow pickup and delivery status in Orders. You can also send a tiffin or small parcel.","पास का डिलीवरी पार्टनर रसोई से पैक भोजन लेकर आपके पते पर पहुँचाता है। ऑर्डर में पिकअप और डिलीवरी देखें। टिफिन या छोटा पार्सल भी भेज सकते हैं।","ନିକଟସ୍ଥ ଡେଲିଭରି ସାଥୀ ରୋଷେଇଘରରୁ ପ୍ୟାକ୍ ଭୋଜନ ଆଣି ଆପଣଙ୍କ ଠିକଣାରେ ପହଞ୍ଚାନ୍ତି। ଅର୍ଡରରେ ପିକଅପ୍ ଓ ଡେଲିଭରି ସ୍ଥିତି ଦେଖନ୍ତୁ। ଟିଫିନ୍ ବା ଛୋଟ ପାର୍ସଲ୍ ମଧ୍ୟ ପଠାଇପାରିବେ।")}</p><Link href="/asap"><UiText text="ASAP Delivery"/> →</Link></section>;
 const welcome=<section className="live-meal-offer pk-home-welcome"><h1>{greeting?<UiText text={greeting.text} values={{name:greeting.name}}/>:<UiText text="Welcome to Paustik"/>}</h1><p>{w("Welcome to Paustik. Discover your favourite home-cooked meals from nearby Mother Kitchens.","पौष्टिक में आपका स्वागत है। आसपास की मदर किचन से अपना पसंदीदा घर का खाना खोजें।","ପୌଷ୍ଟିକକୁ ସ୍ୱାଗତ। ପାଖରେ ଥିବା ମା’ଙ୍କ ରୋଷେଇଘରରୁ ନିଜ ପସନ୍ଦର ଘରୋଇ ଭୋଜନ ଖୋଜନ୍ତୁ।")}</p>{(hasPin||postcodeCoverage)&&available&&kitchenCount>0&&<p className="pk-hero-context">{nearbyText}</p>}<Link href="#customer-discover-filters"><UiText text="Explore meals"/> →</Link></section>;
 const slides=[
  {title:w("Welcome","स्वागत","ସ୍ୱାଗତ"),content:welcome},
  ...(order?[{title:w("Your active order","चालू ऑर्डर","ସକ୍ରିୟ ଅର୍ଡର"),content:orderCard}]:[]),
  ...(!hasPin?[{title:w("Delivery address","डिलीवरी पता","ଡେଲିଭରି ଠିକଣା"),content:addressCard}]:[]),
  ...(kitchen||hasPin?[{title:w("Nearby kitchens","पास की रसोई","ନିକଟସ୍ଥ ରୋଷେଇଘର"),content:recommended}]:[]),
  {title:t("Daily meals"),content:dailyCard},
  {title:t("Weekly meal plans"),content:weeklyCard},
  {title:"ASAP Delivery",content:deliveryCard},
  ...(offer?[{title:w("Offer","ऑफ़र","ଅଫର୍"),content:offerCard}]:[]),
  ...(notice?[{title:w("Latest update","नया अपडेट","ନୂଆ ଅପଡେଟ୍"),content:noticeCard}]:[]),
  ...(newKitchen&&newKitchen.id!==kitchen?.id?[{title:w("New nearby","पास में नया","ପାଖରେ ନୂଆ"),content:kitchenCard(newKitchen,w("New nearby","पास में नया","ପାଖରେ ନୂଆ"))}]:[]),
 ];
 return <div className="meal-promos"><MarketSlides video slides={slides} controlTargetId="customer-video-control"/></div>;
}
