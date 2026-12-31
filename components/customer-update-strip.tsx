"use client";
import Link from "next/link";
import {useEffect,useId,useRef,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {AppIcon} from "./app-icon";
import {HomeCarousel} from "./home-carousel";
import {useUiLanguage} from "./ui-language";
import "@/lib/workspace-refinement-copy";
import {dailyFoodStory,foodStoryForMeal,storyText,type FoodStory} from "@/lib/food-stories";
import {namedMealIllustration} from "@/lib/meal-illustration";
import {indiaDate} from "@/lib/service-windows";
import {customerActiveOrderStatus,customerBookingStatus} from "@/lib/customer-home-highlights";
import type {HighlightOrder,HighlightBooking} from "@/lib/customer-home-highlights";
import type {DiscoveryOffer} from "./customer-discovery-shelf";

function UpdateDialog({title,className,trigger,children}:{title:string;className:string;trigger:ReactNode;children:ReactNode}){
 const dialog=useRef<HTMLDialogElement>(null),button=useRef<HTMLButtonElement>(null),id=useId();
 const [open,setOpen]=useState(false);
 const {t}=useUiLanguage();
 useEffect(()=>{if(open&&!dialog.current?.open)dialog.current?.showModal();},[open]);
 // Keep the native modal out of the horizontally scrolling card rail.
 // Restore the trigger without scrolling either the rail or the page.
 return <><button ref={button} type="button" className={className} aria-haspopup="dialog" onClick={()=>setOpen(true)}>{trigger}</button>
  {open&&createPortal(<dialog ref={dialog} className="pk-update-dialog" aria-labelledby={id} onClose={event=>{event.stopPropagation();setOpen(false);button.current?.focus({preventScroll:true});}} onCancel={event=>event.stopPropagation()}>
   <header><h2 id={id}>{title}</h2><button type="button" aria-label={t("Close")} onClick={()=>dialog.current?.close()}>×</button></header>
   <div className="pk-update-dialog-content">{children}</div>
  </dialog>,document.body)}</>;
}
function StoryContent({story}:{story:FoodStory}){
 const {language,t}=useUiLanguage();
 return <><p>{storyText(story.fact,language)}</p><h3>{t("Preparation idea")}</h3><p>{storyText(story.idea,language)}</p><a href={story.source} target="_blank" rel="noopener noreferrer">{t("Read the source")} ↗</a></>;
}
function StoryPicture({story}:{story:FoodStory}){
 const image=namedMealIllustration({name:story.name[0],category:story.category});
 return <span className="pk-update-picture pk-update-picture-food" aria-hidden="true">{image?
  // eslint-disable-next-line @next/next/no-img-element -- Bundled illustrative catalogue image, not a paid asset.
  <img src={image} width={52} height={52} alt="" loading="lazy"/>:<AppIcon name="meal"/>}</span>;
}
export function DishFoodStory({name}:{name?:string}){
 const {language,t}=useUiLanguage(),story=foodStoryForMeal(name);
 if(!story)return null;
 return <UpdateDialog className="pk-dish-food-story" title={storyText(story.name,language)} trigger={<><AppIcon name="meal"/><span>{t("Did you know?")}</span><span aria-hidden="true">›</span></>}>
   <StoryContent story={story}/>
 </UpdateDialog>;
}
function Copy({title,detail}:{title:string;detail:string}){return <span className="pk-update-copy"><strong>{title}</strong><small>{detail}</small></span>;}
function Arrow(){return <span className="pk-update-arrow" aria-hidden="true">›</span>;}
export function CustomerUpdateStrip({today,offer=null,orders=[],bookings=[]}:{bookings?:readonly HighlightBooking[];today?:string;offer?:DiscoveryOffer|null;orders?:readonly HighlightOrder[]}){
 const {t,language}=useUiLanguage(),id=useId();
 const daily=dailyFoodStory(today??indiaDate());
 const sorted=[...orders].filter(order=>!["DELIVERED","CANCELLED","FAILED"].includes(order.status)).sort((a,b)=>Number(b.paymentDue)-Number(a.paymentDue));
 const pending=bookings.filter(booking=>["REQUESTED","ACCEPTED"].includes(booking.status)).sort((a,b)=>Number(b.status==="ACCEPTED")-Number(a.status==="ACCEPTED"));
 const count=sorted.length+pending.length;
 // Prefer actionable orders, but open food discovery when there is nothing active.
 const [tab,setTab]=useState<"info"|"orders">(count>0?"orders":"info");
 const percent=offer?.headline.match(/^(\d+(?:\.\d+)?)% off delivery$/);
 const headline=offer?(offer.id===""?t("Free first delivery"):percent?t("{count}% off delivery",{count:percent[1]}):offer.headline):"";
 return <div className="pk-home-update-strip">
  <div className="pk-update-tabs" role="group" aria-label={t("Your updates")}>
   <button type="button" aria-pressed={tab==="orders"} aria-controls={id+"-orders"} onClick={()=>setTab("orders")}>{t("Active orders")}{count>0&&<span className="pk-update-count">{sorted.length===8||pending.length===50?count+"+":count}</span>}</button>
   <button type="button" aria-pressed={tab==="info"} aria-controls={id+"-info"} onClick={()=>setTab("info")}>{t("Did you know?")}</button>
  </div>
  <div id={id+"-info"} hidden={tab!=="info"}>
   <HomeCarousel id="home-updates-rail" title="Did you know?" hideHeading hideArrows count={(offer?1:0)+1}>
    <UpdateDialog className="pk-update-card pk-update-story" title={storyText(daily.name,language)} trigger={<><StoryPicture story={daily}/><Copy title={t("Explore Indian foods")} detail={t("Today’s pick: {name}",{name:storyText(daily.name,language)})}/><Arrow/></>}>
     <StoryContent story={daily}/>
    </UpdateDialog>
    {offer&&<UpdateDialog className="pk-update-card pk-update-offer" title={headline} trigger={<><span className="pk-update-picture" aria-hidden="true"><AppIcon name="orders"/></span><Copy title={headline} detail={t("On eligible deliveries")}/><Arrow/></>}>
     <p>{offer.id===""?t("First eligible delivery only. Later plan days may cost extra."):offer.text}</p>
    </UpdateDialog>}
   </HomeCarousel>
  </div>
  <div id={id+"-orders"} hidden={tab!=="orders"}>
   {count>0?<HomeCarousel id="home-active-orders-rail" title="Active orders" hideHeading hideArrows count={count}>
    {pending.map(booking=><Link key={booking.id} className={"pk-update-card "+(booking.status==="ACCEPTED"?"pk-update-payment":"pk-update-order")} href="/customer/cart#meal-review"><span className="pk-update-picture" aria-hidden="true"><AppIcon name={booking.status==="ACCEPTED"?"pay":"orders"}/></span><Copy title={t(customerBookingStatus(booking))} detail={booking.summary.trips.flatMap(trip=>trip.meals).join(", ")}/><Arrow/></Link>)}
    {sorted.map(order=><Link key={order.id} className={"pk-update-card "+(order.paymentDue?"pk-update-payment":"pk-update-order")} href={order.href}>
     <span className="pk-update-picture" aria-hidden="true"><AppIcon name={order.paymentDue?"pay":"orders"}/></span>
     <Copy title={t(customerActiveOrderStatus(order.status,order.paymentDue))} detail={[order.items.map(item=>(item.quantity>1?item.quantity+" × ":"")+item.mealName).join(", "),order.kitchenName].filter(Boolean).join(" · ")}/><Arrow/>
    </Link>)}
   </HomeCarousel>:<Link className="pk-update-card pk-update-order" href="/customer/orders"><span className="pk-update-picture"><AppIcon name="orders"/></span><Copy title={t("No active orders")} detail={t("View orders")}/><Arrow/></Link>}
  </div>
 </div>;
}
