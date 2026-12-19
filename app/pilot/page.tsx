import Link from "next/link";
import {UiText} from "@/components/ui-language";
import type {Metadata} from "next";
import {getCurrentUser} from "@/lib/auth";
import {publicPilotEnabled,PILOT_KITCHENS} from "@/lib/pilot-catalog";
import {PilotHub} from "@/components/pilot-hub";
import {notFound,redirect} from "next/navigation";
export const metadata:Metadata={title:"Practice kitchens · Paustik pilot",robots:{index:false,follow:true}};
export const dynamic="force-dynamic";
export default async function PilotPage({searchParams}:{searchParams:Promise<{kitchen?:string;pay?:string}>}){
 const [user,params]=await Promise.all([getCurrentUser(),searchParams]);
 if(!publicPilotEnabled()&&user?.status!=="ACTIVE")notFound();
 if(user&&user.status!=="ACTIVE")redirect("/account/pending");
 const initialKitchen=PILOT_KITCHENS.some(k=>k.id===params.kitchen)?params.kitchen!:PILOT_KITCHENS[0].id;
 return <main className="pilot-hub"><Link className="button" href="/customer/dashboard"><UiText text="Order from live kitchens"/> →</Link><PilotHub authenticated={user?.status==="ACTIVE"} initialKitchen={initialKitchen} paymentOrderId={params.pay}/></main>;
}
