"use client";
import Link from "next/link";
import {useEffect,useId,useRef,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {AppIcon} from "./app-icon";
import {HomeCarousel} from "./home-carousel";
import {useUiLanguage} from "./ui-language";
import {dailyFoodStory,foodStoryForMeal,storyText,type FoodStory} from "@/lib/food-stories";
import {namedMealIllustration} from "@/lib/meal-illustration";
import {indiaDate} from "@/lib/service-windows";
import type {HighlightOrder} from "@/lib/customer-home-highlights";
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
export function CustomerUpdateStrip({today,offer=null,orders=[]}:{today?:string;offer?:DiscoveryOffer|null;orders?:readonly HighlightOrder[]}){
 const {t,language}=useUiLanguage();
 const daily=dailyFoodStory(today??indiaDate());
 const sorted=[...orders].sort((a,b)=>Number(b.paymentDue)-Number(a.paymentDue)).slice(0,2);
 const percent=offer?.headline.match(/^(\d+(?:\.\d+)?)% off delivery$/);
 const headline=offer?(offer.id===""?t("Free first delivery"):percent?t("{count}% off delivery",{count:percent[1]}):offer.headline):"";
 return <div className="pk-home-update-strip">
  <HomeCarousel id="home-updates-rail" title="Your updates" hideHeading hideArrows count={sorted.length+(offer?1:0)+1}>
   {sorted.map(order=><Link key={order.id} className={"pk-update-card "+(order.paymentDue?"pk-update-payment":"pk-update-order")} href={order.href}>
    <span className="pk-update-picture" aria-hidden="true"><AppIcon name={order.paymentDue?"pay":"orders"}/></span>
    <Copy title={t(order.paymentDue?"Payment pending":"Your active order")} detail={[order.kitchenName,order.items[0]?.mealName].filter(Boolean).join(" · ")}/><Arrow/>
   </Link>)}
   {offer&&<UpdateDialog className="pk-update-card pk-update-offer" title={headline} trigger={<><span className="pk-update-picture" aria-hidden="true"><AppIcon name="orders"/></span><Copy title={headline} detail={t("On eligible deliveries")}/><Arrow/></>}>
    <p>{offer.id===""?t("First eligible delivery only. Later plan days may cost extra."):offer.text}</p>
   </UpdateDialog>}
   <UpdateDialog className="pk-update-card pk-update-story" title={storyText(daily.name,language)} trigger={<><StoryPicture story={daily}/><Copy title={t("Did you know?")} detail={storyText(daily.name,language)}/><Arrow/></>}>
    <StoryContent story={daily}/>
   </UpdateDialog>
  </HomeCarousel>
 </div>;
}
