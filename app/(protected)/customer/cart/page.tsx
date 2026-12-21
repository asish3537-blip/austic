import {requireRole} from "@/lib/auth";
import {CustomerCartScreen} from "@/components/customer-cart-screen";
export const dynamic="force-dynamic";
export default async function Page(){
 await requireRole("CUSTOMER");
 return <CustomerCartScreen/>;
}
