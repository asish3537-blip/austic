import {notFound} from "next/navigation";
import {getCurrentUser} from "@/lib/auth";
import {kitchenTips,TipError} from "@/lib/kitchen-tips";
import {KitchenTipReceipt} from "@/components/kitchen-tip-receipt";
export const dynamic="force-dynamic";
export default async function TipReceipt({params}:{params:Promise<{id:string}>}){
 const a=await getCurrentUser(),{id}=await params;if(!a||a.status!=="ACTIVE"||!["CUSTOMER","MOTHER","ADMIN"].includes(a.role)||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))notFound();
 if(!kitchenTips.configMode())notFound();
 let receipt;try{receipt=await kitchenTips.getReceipt(a,id);}catch(e){if(e instanceof TipError&&[403,404].includes(e.status))notFound();throw e;}
 return <KitchenTipReceipt receipt={receipt} partner={a.role!=="CUSTOMER"}/>;
}
