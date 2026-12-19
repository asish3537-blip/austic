import Link from "next/link";
import {RazorpayPayment} from "@/components/razorpay-payment";
import {notFound,redirect} from "next/navigation";
import {getCurrentUser,roleHome} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {uuidPattern,orderUpdatePath,isFinalOrder} from "@/lib/notification-target";
import {OrderUpdateSignIn} from "@/components/order-update-sign-in";
import {UiText,UiDate} from "@/components/ui-language";
export const dynamic="force-dynamic";
export default async function OrderUpdate({params}:{params:Promise<{orderId:string}>}){
 const {orderId}=await params;if(!uuidPattern.test(orderId))notFound();
 const user=await getCurrentUser();if(!user)return <OrderUpdateSignIn path={orderUpdatePath(orderId)}/>;
 if(user.status!=="ACTIVE")redirect(roleHome(user));
 const scope=user.role==="CUSTOMER"?{customerId:user.id}:user.role==="MOTHER"?{mother:{userId:user.id}}:user.role==="DELIVERY_AGENT"?{delivery:{agent:{userId:user.id}}}:user.role==="ADMIN"?{}:null;
 if(!scope)notFound();
 const order=await prisma.order.findFirst({where:{id:orderId,...scope},select:{id:true,orderNumber:true,status:true,paymentStatus:true,scheduledFor:true,totalAmount:true,currency:true,productRequest:{select:{id:true}},kitchen:{select:{name:true}},items:{select:{mealName:true,quantity:true}},delivery:{select:{id:true,status:true}}}});
 if(!order){if(user.role==="DELIVERY_AGENT")redirect("/delivery/dashboard#delivery-jobs");notFound();}
 const href=user.role==="ADMIN"?"/admin/orders?q="+encodeURIComponent(order.orderNumber):user.role==="MOTHER"?(order.productRequest?"/mother/marketplace#product-requests":"/mother/dashboard#order-"+order.id):user.role==="DELIVERY_AGENT"?"/delivery/dashboard?delivery="+order.delivery!.id+"#job-"+order.delivery!.id:(order.productRequest?"/customer/purchases":"/customer/orders")+(isFinalOrder(order.status)?"?history=1":"")+"#order-"+order.id;
 return <main className="dashboard-shell"><section className="dashboard-card"><span className="eyebrow"><UiText text="Order update"/></span><h1>{order.orderNumber}</h1><h2>{order.kitchen.name}</h2><p><UiText text={order.status.toLowerCase().replaceAll("_"," ")}/></p><p><UiDate value={order.scheduledFor.toISOString()}/></p><ul>{order.items.map((item,i)=><li key={i}>{item.quantity} × {item.mealName}</li>)}</ul><p><UiText text="Total"/>: {new Intl.NumberFormat("en-IN",{style:"currency",currency:order.currency.trim()}).format(Number(order.totalAmount))}</p><p><UiText text="Payment status"/>: <UiText text={order.paymentStatus.toLowerCase().replaceAll("_"," ")}/></p>{user.role==="CUSTOMER"&&order.paymentStatus==="PENDING"&&!isFinalOrder(order.status)&&<RazorpayPayment orderId={order.id}/>}<Link className="button" href={href}><UiText text="View order"/> →</Link></section></main>;
}
