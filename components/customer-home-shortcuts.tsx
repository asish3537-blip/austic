"use client";
import Link from "next/link";
import {useRef} from "react";
import {AppIcon} from "./app-icon";
import {UiText,useUiLanguage} from "./ui-language";
import {CustomerCartButton} from "./customer-cart-provider";
import {CustomerPaySummary} from "./customer-pay-summary";
import {AutomaticDeliveryVouchers,CouponShelf,type CouponCard} from "./coupon-shelf";


export function CustomerHomeShortcuts({offer,extra}:{offer:{id:string;headline:string;text:string}|null;extra:CouponCard[]|null}){
 const dialog=useRef<HTMLDialogElement>(null);
 const {t}=useUiLanguage();
 return <><nav className="pk-shortcuts-shelf" aria-label={t("Customer shortcuts")}>
 <h2 className="pk-shortcuts-heading">{t("Customer shortcuts")}</h2>
 <div id="home-shortcuts-rail" className="pk-shortcuts-grid" data-card-count="8">
  <Link className="pk-shortcut-pantry" href="/customer/marketplace"><AppIcon name="shop"/><strong><UiText text="Paustik Pantry"/></strong></Link>
  <CustomerCartButton dashboard/>
  <button className="pk-shortcut-coupon" type="button" onClick={()=>dialog.current?.showModal()}><AppIcon name="orders"/><strong><UiText text="Coupons & vouchers"/></strong></button>
  <CustomerPaySummary/>
  <Link className="pk-shortcut-orders" href="/customer/orders?history=1#past-orders"><AppIcon name="orders"/><strong><UiText text="Order history"/></strong></Link>
  <Link className="pk-shortcut-plans" href="/customer/orders?plans=1#meal-plans"><AppIcon name="calendar"/><strong><UiText text="Your plans"/></strong></Link>
  <a className="pk-shortcut-location" href="#customer-area-check"><AppIcon name="route"/><strong><UiText text="Check delivery location"/></strong></a>
  <Link className="pk-shortcut-earn" href="#earn-with-paustik"><AppIcon name="pay"/><strong><UiText text="Earn with Paustik"/></strong></Link>
 </div>
 </nav>
 <dialog ref={dialog} className="pk-coupon-dialog" aria-labelledby="pk-coupon-title">
  <header><h2 id="pk-coupon-title"><UiText text="Coupons & vouchers"/></h2><button type="button" aria-label={t("Close")} onClick={()=>dialog.current?.close()}>×</button></header>
  {offer&&<p>{offer.text}</p>}
  <AutomaticDeliveryVouchers/>
  <CouponShelf items={extra}/>
 </dialog></>;
}
