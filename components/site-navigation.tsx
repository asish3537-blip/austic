"use client";
import {AppIcon} from "@/components/app-icon";
import {PwaInstallButton} from "@/components/pwa-runtime";
import {AppUpdateControl} from "@/components/app-update-control";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {isSchoolRoute} from "@/lib/service-brand";
import {UiText,useUiLanguage} from "@/components/ui-language";
export function SiteNavigation({mobile=false}:{mobile?:boolean}){
 const path=usePathname();
 const school=isSchoolRoute(path);
 const {t}=useUiLanguage();
 if(!school){
   if(!mobile)return <nav className="header-nav home-primary" aria-label={t("Main navigation")}>
     <Link href="/browse">{t("Browse meals")}</Link>
     <Link href="/asap">{t("ASAP Delivery")}</Link>
     <Link href="/customer/orders">{t("Orders & tracking")}</Link>
     <Link href="/join/delivery">Ride with ASAP</Link>
   </nav>;
   const roles = [
     {icon:"meal", title:"For customers", links:[["Browse meals","/browse"],["Meal Plans","/customer/dashboard?mode=subscription"],["ASAP Delivery","/asap"]]},
     {icon:"home", title:"For Mother Kitchens", links:[["Start a Mother Kitchen","/mother-guide"],["Join as a Mother Kitchen","/join/mother"]]},
     {icon:"jobs", title:"ASAP Delivery partners", links:[["Rider sign in","/sign-in?rider=1"],["How local delivery works","/delivery-guide"],["Register with ASAP","/join/delivery"]]}
   ] as const;
   return <nav className="mobile-nav-panel home-menu" aria-label={t("Menu")}>
     <div className="home-menu-auth">
       <Link href="/sign-in">{t("Sign in")}</Link>
       <Link href="/sign-up">{t("Create your account")}</Link>
     </div>
     <div className="home-menu-roles">
       {roles.map(role=><div className="home-menu-role" key={role.icon}>
         <strong><AppIcon name={role.icon}/>{t(role.title)}</strong>
         {role.links.map(([label,href])=><Link key={href} href={href}>{t(label)}</Link>)}
       </div>)}
     </div>
     <div className="home-menu-account">
       <Link href="/help">{t("Help & support")}</Link>
       <Link href="/privacy">{t("Privacy Policy")}</Link><Link href="/help#ordering-policies">{t("Ordering policies")}</Link>
       <Link href="/admin-sign-in">{t("Admin sign in")}</Link>
     </div>
     <div className="home-menu-tools"><PwaInstallButton/><AppUpdateControl/></div>
   </nav>;
 }
 return <nav className={mobile?"mobile-nav-panel school-service-nav":"header-nav school-service-nav"} aria-label={mobile?"Mobile navigation":"Main navigation"}><Link href="/asap">ASAP Delivery</Link><Link href="/school-tiffins"><UiText text="School tiffins"/></Link><Link href="/school-desk"><UiText text="School reception"/></Link><Link href="/"><UiText text="Paustik meals"/></Link><Link href="/help"><UiText text="Help"/></Link>{mobile&&<AppUpdateControl/>}{mobile&&<Link href="/admin-sign-in"><UiText text="Admin sign in"/></Link>}</nav>;
}
export function OpenServiceApp(){const school=isSchoolRoute(usePathname());return school?<Link className="button button-small" href="/school-tiffins"><UiText text="Open ScooFoo"/></Link>:<PwaInstallButton/>;}
