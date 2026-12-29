import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {rejectCrossOrigin,serviceUnavailable} from "@/lib/http";
import {groupCheckout,groupCheckoutSchema} from "@/lib/grouped-checkout";
import {CheckoutError} from "@/lib/checkout-pricing";
import {MarketError} from "@/lib/food-marketplace";
import {scheduleEntityPush} from "@/lib/web-push";
import {scheduleCourierOffers} from "@/lib/courier-offers";
export const runtime="nodejs";
export async function POST(request:Request){
 const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
 const user=await getCurrentUser();
 if(!user||user.role!=="CUSTOMER"||user.status!=="ACTIVE")return NextResponse.json({error:"Active customer sign-in required."},{status:403});
 const parsed=groupCheckoutSchema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"Select two or more distinct items from the same kitchen."},{status:400});
 try{
  const result=await prisma.$transaction(tx=>groupCheckout(tx,user,parsed.data),{timeout:20000});
  if("orderId" in result&&result.orderId){scheduleEntityPush([result.orderId]);scheduleCourierOffers([result.orderId]);}
  return NextResponse.json(result,{headers:{"Cache-Control":"private, no-store"}});
 }catch(error){
  if(error instanceof CheckoutError||error instanceof MarketError)return NextResponse.json({error:error.message},{status:409});
  if(error instanceof Error&&error.message==="Insufficient kitchen share for delivery")return NextResponse.json({error:"This order does not cover the kitchen delivery share. Choose a different order."},{status:409});
  console.error("Grouped checkout failed",error instanceof Error?error.name:"unknown");
  return serviceUnavailable();
 }
}
