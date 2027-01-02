import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {rejectCrossOrigin} from "@/lib/http";
import {readBoundedBody} from "@/lib/request-body";
import {bookingEnabled,bookingAction,changeBooking,listBookings} from "@/lib/combined-booking";
import {CheckoutError} from "@/lib/checkout-pricing";
import {MarketError} from "@/lib/food-marketplace";
import {planPayLaterEnabled} from "@/lib/pay-later";
import {scheduleEntityPush} from "@/lib/web-push";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(){
 const u=await getCurrentUser();
 if(!u||u.status!=="ACTIVE"||!["MOTHER","CUSTOMER"].includes(u.role))return reply({},403);
 if(!bookingEnabled())return reply({enabled:false});
 try{return reply({enabled:true,planPayLater:planPayLaterEnabled(),orderCredit:process.env.PAUSTIK_ORDER_WALLET_REFUNDS==="true",requests:await listBookings(prisma,u)});}
 catch{return reply({error:"Unable to load meal requests."},503);}
}
export async function POST(request:Request){
 const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
 const user=await getCurrentUser();
 if(!user||user.status!=="ACTIVE"||!["MOTHER","CUSTOMER"].includes(user.role)||!bookingEnabled())return reply({},403);
 const input=bookingAction.safeParse(await readBoundedBody(request,16384).then(JSON.parse).catch(()=>null));
 if(!input.success)return reply({error:"Review your meal selection."},400);
 try{
  const result=await prisma.$transaction(tx=>changeBooking(tx,user,input.data),{timeout:15000,isolationLevel:"Serializable"});
  if("id" in result&&result.id)scheduleEntityPush([result.id,...("orderIds" in result&&result.orderIds?result.orderIds:[])]);
  return reply(result);
 }catch(e){
  if(e instanceof CheckoutError)return reply({error:e.message},409);
  if(e instanceof MarketError)return reply({error:e.message},e.status);
  return reply({error:"Refresh your cart and check the order status before retrying."},409);
 }
}
