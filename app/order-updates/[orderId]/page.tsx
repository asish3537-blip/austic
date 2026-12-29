import { PickupLiveRoute } from "@/components/delivery-live-route";
import { OrderTracking } from "@/components/order-tracking";
import { OrderProgressPanel } from "@/components/order-progress";
import { OrderActions } from "@/components/order-actions";
import {OrderUpdateCard} from "@/components/order-update-card";
import {RazorpayPayment} from "@/components/razorpay-payment";
import {DeliveryPaymentPrompt} from "@/components/delivery-payment-prompt";
import {isFulfillableCod} from "@/lib/cod";
import {notFound,redirect} from "next/navigation";
import {getCurrentUser,roleHome} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import type { Prisma } from "@/app/generated/prisma/client";
import {uuidPattern,orderUpdatePath,isFinalOrder} from "@/lib/notification-target";
import {OrderUpdateSignIn} from "@/components/order-update-sign-in";
export const dynamic="force-dynamic";
export default async function OrderUpdate({params}:{params:Promise<{orderId:string}>}){
 const {orderId}=await params;if(!uuidPattern.test(orderId))notFound();
 const user=await getCurrentUser();if(!user)return <OrderUpdateSignIn path={orderUpdatePath(orderId)}/>;
 if(user.status!=="ACTIVE")redirect(roleHome(user));
 const scope:Prisma.OrderWhereInput|null=user.role==="CUSTOMER"?{customerId:user.id}:user.role==="MOTHER"?{mother:{userId:user.id}}:user.role==="DELIVERY_AGENT"?{delivery:{agent:{userId:user.id,verificationStatus:"APPROVED"},acceptedAt:{not:null}}}:user.role==="ADMIN"?{}:null;
 if(!scope)notFound();
 const order=await prisma.order.findFirst({where:{id:orderId,...scope},select:{id:true,orderNumber:true,status:true,paymentStatus:true,scheduledFor:true,totalAmount:true,currency:true,subscriptionId:true,policySnapshot:true,payments:{where:{status:"PENDING"},select:{amount:true,currency:true,provider:true,weeklyPaymentId:true}},productRequest:{select:{id:true}},kitchen:{select:{id:true,name:true}},items:{select:{mealName:true,quantity:true}},delivery:{select:{id:true,status:true}},events:{orderBy:{createdAt:"desc"},take:30,select:{status:true,createdAt:true}}}});
 if(!order){if(user.role==="DELIVERY_AGENT")redirect("/delivery/dashboard#delivery-jobs");notFound();}
 const href=user.role==="ADMIN"?"/admin/orders?q="+encodeURIComponent(order.orderNumber):user.role==="MOTHER"?(order.productRequest?"/mother/marketplace#product-requests":"/mother/dashboard#order-"+order.id):user.role==="DELIVERY_AGENT"?"/delivery/dashboard?delivery="+order.delivery!.id+"#job-"+order.delivery!.id:(order.productRequest?"/customer/purchases":"/customer/orders")+(isFinalOrder(order.status)?"?history=1":"")+"#order-"+order.id;
 const total=new Intl.NumberFormat("en-IN",{style:"currency",currency:order.currency.trim()}).format(Number(order.totalAmount));
 const [pending]=order.payments;
 const atDelivery=isFulfillableCod(order)&&order.status==="OUT_FOR_DELIVERY"&&order.delivery?.status==="OUT_FOR_DELIVERY"&&order.paymentStatus==="PENDING"&&order.payments.length===1&&pending?.currency.trim()==="INR"&&!pending.weeklyPaymentId&&["cash_on_delivery","razorpay"].includes(pending.provider);
 const showPayment=user.role==="CUSTOMER"&&!order.subscriptionId&&order.paymentStatus==="PENDING"&&!isFinalOrder(order.status)&&!atDelivery;
 const events=order.events.toReversed().map(event=>({status:event.status,at:event.createdAt.toISOString()}));
 const tracking=user.role==="CUSTOMER"?<><OrderTracking initiallyOpen orderId={order.id} orderNumber={order.orderNumber}/><OrderActions orderNumber={order.orderNumber} kitchenId={order.kitchen.id} mealName={order.items[0]?.mealName??""} productsOnly={Boolean(order.productRequest)}/></>:<><OrderProgressPanel initiallyOpen orderId={order.id} status={order.status} events={events}/>{user.role==="MOTHER"&&order.status==="DELIVERY_ASSIGNED"&&<PickupLiveRoute orderId={order.id}/>}</>;
 return <OrderUpdateCard order={{orderNumber:order.orderNumber,status:order.status,paymentStatus:order.paymentStatus,scheduledFor:order.scheduledFor.toISOString(),kitchenName:order.kitchen.name,total,items:order.items}} href={href} tracking={tracking} paymentAction={atDelivery&&user.role==="DELIVERY_AGENT"?<DeliveryPaymentPrompt orderId={order.id} duePaise={Math.round(Number(pending.amount)*100)} audience="rider"/>:showPayment?<RazorpayPayment orderId={order.id}/>:undefined}/>;
}
