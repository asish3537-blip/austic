"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {isSchoolRoute} from "@/lib/service-brand";
import {BrandWordmark} from "@/components/brand-wordmark";
import {ScoofooWordmark} from "@/components/scoofoo-wordmark";
import {useUiLanguage} from "@/components/ui-language";
export function HeaderBrand({homeHref="/",compact=false}:{homeHref?:string;compact?:boolean}){
 const school=isSchoolRoute(usePathname());
 const {language}=useUiLanguage();
 return <Link className={compact?"app-brand-link":"brand"} href={school?"/scoofoo":homeHref} aria-label={school?"ScooFoo by Paustik":"Paustik app home"}>{school?<ScoofooWordmark/>:<><span className="header-desktop-wordmark"><BrandWordmark className={compact?"":"brand-wordmark"} width={compact?160:640} height={compact?78:310} priority/></span><span className="header-mobile-name" lang={language}>{language==="hi"?"पौष्टिक":language==="or"?"ପୌଷ୍ଟିକ୍":"Paustik"}</span></>}</Link>;
}
