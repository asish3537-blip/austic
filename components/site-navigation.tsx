"use client";
import {PwaInstallButton} from "@/components/pwa-runtime";
import {AppUpdateControl} from "@/components/app-update-control";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {isSchoolRoute} from "@/lib/service-brand";
import {AsapBrandLink} from "@/components/asap-delivery-brand";
import {UiText} from "@/components/ui-language";
export function SiteNavigation({mobile=false}:{mobile?:boolean}){
 const school=isSchoolRoute(usePathname());
 if(school)return <nav className={mobile?"mobile-nav-panel school-service-nav":"header-nav school-service-nav"} aria-label={mobile?"Mobile navigation":"Main navigation"}><Link href="/school-tiffins"><UiText text="School tiffins"/></Link><Link href="/school-desk"><UiText text="School reception"/></Link><Link href="/"><UiText text="Paustik meals"/></Link><Link href="/help"><UiText text="Help"/></Link>{mobile&&<AppUpdateControl/>}{mobile&&<Link href="/admin-sign-in"><UiText text="Admin sign in"/></Link>}</nav>;
 return <nav className={mobile?"mobile-nav-panel":"header-nav"} aria-label={mobile?"Mobile navigation":"Main navigation"}><Link href="/"><UiText text="Explore our website"/></Link><Link href="/browse"><UiText text="Browse meals"/></Link><Link href="/join/mother"><UiText text="Mother Kitchens"/></Link><AsapBrandLink/><Link className="sf-nav-link" href="/scoofoo" aria-label="ScooFoo school tiffins"><span className="sf-nav-wordmark">Scoo<span>Foo</span></span></Link>{mobile&&<PwaInstallButton/>}{mobile&&<Link href="/#meal-plans"><UiText text="Meals"/></Link>}{mobile&&<Link href="/sign-up"><UiText text="Create your account"/></Link>}{mobile&&<Link href="/join/delivery"><UiText text="Delivery agent"/></Link>}{mobile&&<Link href="/help"><UiText text="Help"/></Link>}{mobile&&<AppUpdateControl/>}{mobile&&<Link href="/admin-sign-in"><UiText text="Admin sign in"/></Link>}</nav>;
}
export function OpenServiceApp(){const school=isSchoolRoute(usePathname());return school?<Link className="button button-small" href="/school-tiffins"><UiText text="Open ScooFoo"/></Link>:<PwaInstallButton/>;}
