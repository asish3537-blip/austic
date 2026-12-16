"use client";
import {AsapWordmark} from "@/components/asap-delivery-brand";
import {ScrollToTopLink} from "@/components/scroll-to-top-link";
import {usePathname} from "next/navigation";
import {isSchoolRoute} from "@/lib/service-brand";
import {BrandWordmark} from "@/components/brand-wordmark";
import {ScoofooWordmark} from "@/components/scoofoo-wordmark";
export function HeaderBrand({compact=false,rider=false,mother=false}:{mother?:boolean;compact?:boolean;rider?:boolean}){
 const path=usePathname(),school=isSchoolRoute(path);
 if(rider||path==="/asap"||path==="/join/delivery"||path==="/delivery-guide")return <ScrollToTopLink className="asap-top" href={rider?"/delivery/dashboard":"/asap"} ariaLabel="ASAP Delivery · Back to top"><AsapWordmark/><span>Delivery</span></ScrollToTopLink>;
 if(mother||path==="/join/mother"||path==="/mother-guide")return <ScrollToTopLink className="mother-wordmark" href={mother?"/mother/dashboard":"/mother-guide"} ariaLabel="Paustik Mother Kitchen · Back to top"><BrandWordmark width={160} height={78} priority/><span>Mother Kitchen</span></ScrollToTopLink>;
 return <ScrollToTopLink className={compact?"app-brand-link":"brand"} href={school?"/scoofoo":"/"} ariaLabel={school?"ScooFoo · Back to top":"Paustik home"}>{school?<ScoofooWordmark/>:<BrandWordmark className={compact?"":"brand-wordmark"} width={compact?160:640} height={compact?78:310} priority/>}</ScrollToTopLink>;
}
