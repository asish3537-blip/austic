"use client";
import {AsapWordmark} from "@/components/asap-delivery-brand";
import {ScrollToTopLink} from "@/components/scroll-to-top-link";
import {usePathname} from "next/navigation";
import {isSchoolRoute} from "@/lib/service-brand";
import {BrandWordmark} from "@/components/brand-wordmark";
import {ScoofooWordmark} from "@/components/scoofoo-wordmark";
export function HeaderBrand({compact=false,rider=false}:{compact?:boolean;rider?:boolean}){
 const path=usePathname(),school=isSchoolRoute(path);
 if(rider||path==="/asap"||path==="/join/delivery"||path==="/delivery-guide")return <ScrollToTopLink className="asap-top" href={rider?"/delivery/dashboard":"/asap"} ariaLabel="ASAP Delivery · Back to top"><AsapWordmark/><span>Delivery</span></ScrollToTopLink>;
 return <ScrollToTopLink className={compact?"app-brand-link":"brand"} href={school?"/scoofoo":"/"} ariaLabel={school?"ScooFoo · Back to top":"Paustik home"}>{school?<ScoofooWordmark/>:<BrandWordmark className={compact?"":"brand-wordmark"} width={compact?160:640} height={compact?78:310} priority/>}</ScrollToTopLink>;
}
