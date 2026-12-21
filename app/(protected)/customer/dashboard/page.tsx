import {OrderGreeting} from "@/components/order-greeting";
import {isCashOrder} from "@/lib/cod";
import { OrderCalls } from "@/components/order-calls";
import {KitchenSamples} from "@/components/market-highlights";
import {OfferHero} from "@/components/offer-hero";
import {currentCampaign,otherOffers} from "@/lib/current-campaign";
import {AsapWordmark} from "@/components/asap-delivery-brand";
import { expireOverdueOrders } from "@/lib/overdue-orders";
import Link from "next/link";
import {requireRole} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {isLocalAuthMode} from "@/lib/local-auth-mode";
import {KitchenDiscovery} from "@/components/kitchen-discovery";
import {loadCustomerKitchenDiscovery,sampleCustomerKitchens} from "@/lib/customer-kitchens";
import {OrdersRefresh} from "@/components/orders-refresh";
import { CustomerOrderTime } from "@/components/customer-order-time";
import {AppIcon} from "@/components/app-icon";
import {UiText} from "@/components/ui-language";
import { indiaMinutes } from "@/lib/service-windows";
export default async function CustomerDashboard({searchParams}:{searchParams:Promise<{preview?:string;mode?:string|string[];q?:string|string[];diet?:string|string[]}>}){
 const user=await requireRole("CUSTOMER"),params=await searchParams;
 const mode=params.mode==="once"?"once":params.mode==="subscription"||!params.q?"subscription":"all";
 if(!isLocalAuthMode())await expireOverdueOrders(user.id);
 const [discovered,recent,offer,extra]=await Promise.allSettled([loadCustomerKitchenDiscovery(user.id),isLocalAuthMode()?Promise.resolve([]):prisma.order.findMany({where:{customerId:user.id,status:{notIn:["DELIVERED","CANCELLED","FAILED"]}},orderBy:{orderedAt:"desc"},take:10,select:{productRequest:{select:{id:true}},id:true,orderNumber:true,status:true,policySnapshot:true,paymentStatus:true,scheduledFor:true,kitchen:{select:{name:true}},items:{select:{mealName:true,quantity:true}}}}),isLocalAuthMode()?null:currentCampaign(user.id),isLocalAuthMode()?[]:otherOffers()]);
 const diet = params.diet === "vegetarian" || params.diet === "non-vegetarian" ? params.diet : "all";
 const query=typeof params.q==="string"?params.q.slice(0,100):"";
 const discovery=discovered.status==="fulfilled"?discovered.value:{kitchens:[],hasDeliveryPin:false,deliveryArea:"",deliveryCity:"",cityHasKitchens:null,areaOperational:null,postalCode:"",available:false};
 const orders=recent.status==="fulfilled"?recent.value:[];
 const nearby=discovery.kitchens.filter(k=>k.canDeliver&&k.distanceKm!=null).sort((a,b)=>a.distanceKm!-b.distanceKm!);
 const recentKitchen=nearby.filter(k=>k.joinedAt).sort((a,b)=>b.joinedAt!-a.joinedAt!)[0];
 const featured=recentKitchen??nearby[0];
 const minutes = indiaMinutes();
 const greeting = minutes < 720 ? "Good morning, {name}" : minutes < 1020 ? "Good afternoon, {name}" : "Good evening, {name}";
 const firstName = user.name.trim().split(/\s+/)[0];
 const canDeliver = discovery.kitchens.some(kitchen => kitchen.canDeliver === true);
 return <main className="dashboard-shell customer-dashboard customer-discovery-home customer-ordering-home"><OfferHero kitchen={featured?{id:featured.id,name:featured.name,fresh:!!recentKitchen}:null} offer={offer.status==="fulfilled"?offer.value:null} extra={extra.status==="fulfilled"?extra.value:null}/>{params.preview==="menus"&&<KitchenSamples/>}<header className="storefront-entry">
    <div className="neighbourhood-heading">
      <div className="neighbourhood-greeting"><h1><UiText text={firstName ? greeting : "Your neighbourhood"} values={{name:firstName}}/></h1><p><UiText text="Explore nearby kitchens and healthy homemade food."/></p></div>
      <Link className="neighbourhood-address" href="/account/settings#delivery-address"><AppIcon name="route"/><span><strong><UiText text={discovery.deliveryArea || "Set delivery address"}/></strong><small><UiText text="Check if Paustik operates in your area"/></small></span></Link>
    </div>
    {discovery.available && discovery.hasDeliveryPin && !canDeliver && <div className="neighbourhood-availability" role="status">
      <strong><UiText text={discovery.areaOperational === false ? "Paustik is not operational at this delivery postcode or location yet." : "Your area is covered, but no nearby kitchen menus are available right now."}/></strong>
      {discovery.areaOperational === false && <p><UiText text="Choose another postcode or delivery location in Settings."/></p>}
      <Link className="button button-small button-quiet" href="/account/settings#delivery-address"><UiText text="Update delivery location"/> →</Link>
    </div>}
    <Link className="asap-strip" href="/asap"><AsapWordmark/><span><strong>ASAP Delivery</strong><small><UiText text="Send a tiffin to a home or school"/></small></span><b>→</b></Link>
    <nav className="service-shortcuts" aria-label="Choose how to order">
      <Link className="service-weekly service-shortcut-link" href="/customer/dashboard?mode=subscription#customer-discover" aria-current={mode === "subscription" ? "page" : undefined}><AppIcon name="menu"/><UiText text="Subscribe to weekly menus"/><span className="service-shortcut-arrow" aria-hidden="true">→</span></Link>
      <Link className="service-meal" href="/customer/dashboard?mode=once#customer-discover" aria-current={mode === "once" ? "page" : undefined}><AppIcon name="meal"/><UiText text="Order a single meal"/></Link>
      <Link className="service-market service-shortcut-link" href="/customer/marketplace"><AppIcon name="shop"/><UiText text="Paustik Food Store"/><span className="service-shortcut-arrow" aria-hidden="true">→</span></Link>
      <Link className="service-help" href="/help#customer-workspace"><AppIcon name="help"/><UiText text="Help & support"/></Link>
    </nav>
  </header>
  {(orders.length>0||recent.status==="rejected")&&<>
  <section className="customer-recent-orders customer-order-status" id="order-history"><div className="kitchen-section-heading"><div><h2><UiText text="Active orders"/></h2></div><Link className="text-link" href="/customer/orders"><UiText text="All orders & history"/> →</Link><OrdersRefresh active={orders.some(o=>!["DELIVERED","CANCELLED","FAILED"].includes(o.status))}/></div>
   {recent.status === "rejected" ? (
     <p role="status"><UiText text="Orders could not load." /> <Link href="/customer/orders"><UiText text="Open your orders to retry →" /></Link></p>
   ) : (
     <ul>
       {orders.slice(0, 2).map(order => (
         <li key={order.id} className="customer-active-order">
           <div className="customer-active-order-main">
             <OrderGreeting status={order.status}/><strong>{order.kitchen.name}</strong>
             <p>{order.items.map(item => item.quantity + " × " + item.mealName).join(", ")}</p>
             <CustomerOrderTime scheduledFor={order.scheduledFor.toISOString()} />
           </div>
           <div className="customer-active-order-actions">
             <span className="customer-status"><UiText text={order.status.toLowerCase().replaceAll("_", " ")} /></span>
             <Link className="customer-active-order-track" href={(order.productRequest ? "/customer/purchases#order-" : "/customer/orders#order-") + order.id}>
               <UiText text={isCashOrder(order.policySnapshot)?"Track order":order.paymentStatus === "PENDING" ? "Pay & track" : "Track order"} /> <span aria-hidden="true">→</span>
             </Link>
           </div>
           <div className="customer-active-order-notes"><OrderCalls key={order.id+order.status} orderId={order.id} status={order.status}/></div>
         </li>
       ))}
     </ul>
   )}
  </section>
  </>}



  <KitchenDiscovery initialQuery={query} initialDiet={diet} key={JSON.stringify([mode,query,diet])} initialMode={mode} kitchens={params.preview==="practice"?[]:discovery.kitchens} sampleKitchens={params.preview==="practice"?sampleCustomerKitchens():[]} hasDeliveryPin={discovery.hasDeliveryPin} deliveryArea={discovery.deliveryArea} areaOperational={discovery.areaOperational} available={discovery.available}/>

  <p className="workspace-explore-link"><Link className="text-link" href="/account/settings#email-preferences"><UiText text="Manage order emails and offers"/> →</Link></p>
 </main>;
}
