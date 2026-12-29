import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {isLocalAuthMode} from "@/lib/local-auth-mode";
import {prisma} from "@/lib/prisma";
import {pendingCartGroups} from "@/lib/pending-customer-cart";
import {razorpayConfig} from "@/lib/razorpay";
import {weeklyCheckoutAvailable,weeklyCheckoutMode} from "@/lib/weekly-payment";
const headers={"Cache-Control":"private, no-store"};
export const dynamic="force-dynamic";
export async function GET(){
 const user=await getCurrentUser();
 if(!user||user.role!=="CUSTOMER"||user.status!=="ACTIVE")return NextResponse.json({error:"Active customer sign-in required."},{status:403,headers});
 if(isLocalAuthMode())return NextResponse.json({groups:[]},{headers});
 try{
  const rows=await prisma.order.findMany({where:{customerId:user.id,paymentStatus:{in:["PENDING","AUTHORIZED"]},status:{notIn:["CANCELLED","FAILED","DELIVERED"]}},orderBy:[{scheduledFor:"asc"},{id:"asc"}],
   select:{id:true,orderNumber:true,status:true,paymentStatus:true,currency:true,policySnapshot:true,orderedAt:true,scheduledFor:true,weeklyPaymentDueAt:true,totalAmount:true,subscriptionId:true,kitchen:{select:{name:true}},items:{select:{mealName:true,quantity:true}},productRequest:{select:{id:true}},
    payments:{where:{status:{in:["PENDING","AUTHORIZED"]}},select:{status:true,amount:true,weeklyPaymentId:true,idempotencyKey:true}},
    subscription:{select:{status:true,policySnapshot:true,mealPlan:{select:{mealCount:true}}}}}});
  const groups=pendingCartGroups(rows,{onlineReady:Boolean(razorpayConfig()&&process.env.RAZORPAY_WEBHOOK_SECRET),weeklyReady:weeklyCheckoutAvailable(user.email),weeklyTest:weeklyCheckoutMode()==="test"});
  return NextResponse.json({groups},{headers});
 }catch{return NextResponse.json({error:"Paustik could not load pending payments. Please try again."},{status:503,headers});}
}
