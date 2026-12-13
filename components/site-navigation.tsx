"use client";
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
 if(path==="/"){
   const groups=[
     {title:"Explore",items:[["Browse meals","/browse"],["Meal Plans","/#meal-plans"],["ASAP Delivery","/asap"],["ScooFoo school tiffins","/scoofoo"]]},
     {title:"Join Paustik",items:[["Mother Kitchens","/join/mother"],["Delivery partners","/join/delivery"]]},
     {title:"Account",items:[["Sign in","/sign-in"],["Create your account","/sign-up"],["Help & support","/help"],["Admin sign in","/admin-sign-in"]]}
   ];
   if(!mobile)return <nav className="header-nav home-primary" aria-label={t("Main navigation")}>
     <Link href="/browse">{t("Browse meals")}</Link>
     <Link href="/asap">{t("ASAP Delivery")}</Link>
     <Link href="/#for-mothers">{t("Join Paustik")}</Link>
     <Link href="/scoofoo" aria-label={t("ScooFoo school tiffins")}>ScooFoo</Link>
   </nav>;
   return <nav className="mobile-nav-panel home-menu" aria-label={t("Menu")}>
     {groups.map(group=><div className="home-menu-group" key={group.title}>
       <strong>{t(group.title)}</strong>
       {group.items.map(([label,href])=><Link key={href} href={href}>{t(label)}</Link>)}
     </div>)}
     <div className="home-menu-group"><strong>{t("Get the app")}</strong><PwaInstallButton/><AppUpdateControl/></div>
   </nav>;
 }
 if(school)return <nav className={mobile?"mobile-nav-panel school-service-nav":"header-nav school-service-nav"} aria-label={mobile?"Mobile navigation":"Main navigation"}><Link href="/school-tiffins"><UiText text="School tiffins"/></Link><Link href="/school-desk"><UiText text="School reception"/></Link><Link href="/"><UiText text="Paustik meals"/></Link><Link href="/help"><UiText text="Help"/></Link>{mobile&&<AppUpdateControl/>}{mobile&&<Link href="/admin-sign-in"><UiText text="Admin sign in"/></Link>}</nav>;
 return <nav className={mobile?"mobile-nav-panel":"header-nav"} aria-label={mobile?"Mobile navigation":"Main navigation"}><Link href="/"><UiText text="Explore our website"/></Link><Link href="/browse"><UiText text="Browse meals"/></Link><Link href="/join/mother"><UiText text="Mother Kitchens"/></Link><Link className="sf-nav-link" href="/scoofoo" aria-label="ScooFoo school tiffins"><span className="sf-nav-wordmark">Scoo<span>Foo</span></span></Link>{mobile&&<PwaInstallButton/>}{mobile&&<Link href="/#meal-plans"><UiText text="Meals"/></Link>}{mobile&&<Link href="/sign-up"><UiText text="Create your account"/></Link>}{mobile&&<Link href="/join/delivery"><UiText text="Delivery agent"/></Link>}{mobile&&<Link href="/help"><UiText text="Help"/></Link>}{mobile&&<AppUpdateControl/>}{mobile&&<Link href="/admin-sign-in"><UiText text="Admin sign in"/></Link>}</nav>;
}
export function OpenServiceApp(){const school=isSchoolRoute(usePathname());return school?<Link className="button button-small" href="/school-tiffins"><UiText text="Open ScooFoo"/></Link>:<PwaInstallButton/>;}
