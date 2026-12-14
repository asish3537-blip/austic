import {GuestOnly} from "@/components/session-view";
import { AndroidApkDownload } from "@/components/android-apk-download";
import {PwaInstallButton} from "@/components/pwa-runtime";
import {PhonePeAppstoreOption} from "@/components/phonepe-appstore-option";
import {UiText} from "@/components/ui-language";
import {BrandWordmark} from "@/components/brand-wordmark";
import {ScoofooWordmark} from "@/components/scoofoo-wordmark";
import Link from "next/link";
import {ScrollToTopLink} from "@/components/scroll-to-top-link";
export function SiteFooter(){return <footer className="paustik-footer footer-refined"><div className="paustik-footer-inner">
 <div className="paustik-footer-heading footer-brand-pair"><ScrollToTopLink className="footer-paustik-logo" href="/" ariaLabel="Paustik home"><BrandWordmark original={false}/></ScrollToTopLink><Link className="footer-school-logo" href="/scoofoo" aria-label="ScooFoo by Paustik"><ScoofooWordmark/></Link></div>
 <div className="paustik-footer-columns footer-columns-simple">
 <nav aria-label="Paustik"><h2><UiText text="Paustik"/></h2><Link href="/"><UiText text="Explore our website"/></Link><Link href="/browse"><UiText text="Find Mother Kitchens"/></Link><Link href="/customer/marketplace"><UiText text="Homemade products"/></Link><Link href="/scoofoo"><UiText text="ScooFoo school tiffins"/></Link><Link href="/asap"><UiText text="ASAP Delivery for packages"/></Link><Link href="/delivery/dashboard"><UiText text="ASAP Delivery for riders"/></Link><Link href="/help"><UiText text="Help & support"/></Link></nav>
 <nav aria-label="Partners" className="partner-footer-links"><GuestOnly><h2><UiText text="Join Paustik"/></h2><Link href="/join/mother"><UiText text="Become a Mother Kitchen Partner"/></Link><Link href="/join/delivery"><UiText text="Become a Delivery Partner"/></Link></GuestOnly><Link href="/partners"><UiText text="Community partners"/></Link></nav>
 <div className="footer-downloads footer-downloads-text"><h2><UiText text="Get the app"/></h2><PwaInstallButton/><AndroidApkDownload/><PhonePeAppstoreOption/></div></div>
 <div className="paustik-footer-bottom"><p className="footer-care-note"><UiText text="Made by mothers. Shared with care. Supporting local kitchens, one meal at a time."/></p><p className="footer-visible-disclaimer"><span aria-hidden="true">*</span> <UiText text="Disclaimer: sample kitchens and Test orders are for practice only. No food is delivered for those orders. Real kitchen availability and delivery depend on local coverage. School tiffins require confirmed school reception."/></p><nav className="footer-visible-legal" aria-label="Privacy and support"><Link href="/privacy"><UiText text="Privacy Policy"/></Link><Link href="/help#ordering-policies"><UiText text="Ordering policies"/></Link><a href="mailto:paustikdelivery@gmail.com"><UiText text="Support"/>: paustikdelivery@gmail.com</a></nav><small><UiText text="© 2026 Paustik. All rights reserved. ScooFoo is a service by Paustik."/></small></div>
 </div></footer>;}
