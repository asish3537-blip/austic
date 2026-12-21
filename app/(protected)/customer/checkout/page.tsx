import {requireRole} from "@/lib/auth";
import {CustomerCheckoutScreen} from "@/components/customer-checkout-screen";
export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<{item?:string}>}){
 await requireRole("CUSTOMER");
 const params=await searchParams;
 return <CustomerCheckoutScreen requestedKey={typeof params.item==="string"?params.item.slice(0,50):undefined}/>;
}
