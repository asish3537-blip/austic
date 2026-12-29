"use client";
import Link from "next/link";
import {useRef} from "react";
import {AppIcon} from "./app-icon";
import {UiText,useUiLanguage} from "./ui-language";
import {CustomerCartButton} from "./customer-cart-provider";
import {CustomerPaySummary} from "./customer-pay-summary";
import {CouponShelf,type CouponCard} from "./coupon-shelf";
import {HomeCarousel} from "./home-carousel";

export function CustomerHomeShortcuts({offer,extra}:{offer:{id:string;headline:string;text:string}|null;extra:CouponCard[]|null}){
 const dialog=useRef<HTMLDialogElement>(null);
 const {t}=useUiLanguage();
 return <><nav className="pk-shortcuts-shelf" aria-label={t("Customer shortcuts")}>
 <HomeCarousel id="home-shortcuts-rail" title="Customer shortcuts" count={6} headingClass="pk-shortcuts-heading">
  <Link className="pk-shortcut-pantry" href="/customer/marketplace"><AppIcon name="shop"/><strong><UiText text="Paustik Pantry"/></strong></Link>
  <CustomerCartButton dashboard/>
  <button className="pk-shortcut-coupon" type="button" onClick={()=>dialog.current?.showModal()}><AppIcon name="orders"/><strong><UiText text="Coupons & vouchers"/></strong></button>
  <CustomerPaySummary/>
  <a className="pk-shortcut-location" href="#customer-area-check"><AppIcon name="route"/><strong><UiText text="Check delivery location"/></strong></a>
  <Link className="pk-shortcut-earn" href="/account/workspaces"><AppIcon name="pay"/><strong><UiText text="Earn with Paustik"/></strong><small><UiText text="Cook at home or deliver nearby"/></small></Link>
 </HomeCarousel>
 </nav>
 <dialog ref={dialog} className="pk-coupon-dialog" aria-labelledby="pk-coupon-title">
  <header><h2 id="pk-coupon-title"><UiText text="Coupons & vouchers"/></h2><button type="button" aria-label={t("Close")} onClick={()=>dialog.current?.close()}>×</button></header>
  {offer&&<p>{offer.text}</p>}
  <CouponShelf items={extra}/>
 </dialog></>;
}
