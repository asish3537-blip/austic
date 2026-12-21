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
import {selectCustomerHighlightKitchens} from "@/lib/customer-home-highlights";
import {latestCustomerHomeNotice} from "@/lib/customer-home-data";
export default async function CustomerDashboard({searchParams}:{searchParams:Promise<{preview?:string;mode?:string|string[];q?:string|string[];diet?:string|string[]}>}){
 const user=await requireRole("CUSTOMER"),params=await searchParams;
 const mode=params.mode==="once"?"once":params.mode==="subscription"||!params.q?"subscription":"all";
 if(!isLocalAuthMode())await expireOverdueOrders(user.id);
 const [discovered,recent,offer,extra,latestNotice]=await Promise.allSettled([loadCustomerKitchenDiscovery(user.id),isLocalAuthMode()?Promise.resolve([]):prisma.order.findMany({where:{customerId:user.id,status:{notIn:["DELIVERED","CANCELLED","FAILED"]}},orderBy:[{scheduledFor:"asc"},{id:"asc"}],take:2,select:{productRequest:{select:{id:true}},id:true,orderNumber:true,status:true,policySnapshot:true,paymentStatus:true,scheduledFor:true,kitchen:{select:{name:true}},items:{select:{mealName:true,quantity:true}}}}),isLocalAuthMode()?null:currentCampaign(user.id),isLocalAuthMode()?[]:otherOffers(),latestCustomerHomeNotice(user.id)]);
 const diet = params.diet === "vegetarian" || params.diet === "non-vegetarian" ? params.diet : "all";
 const query=typeof params.q==="string"?params.q.slice(0,100):"";
 const discovery=discovered.status==="fulfilled"?discovered.value:{kitchens:[],hasDeliveryPin:false,deliveryArea:"",deliveryCity:"",cityHasKitchens:null,areaOperational:null,postalCode:"",available:false};
 const orders=recent.status==="fulfilled"?recent.value:[];
 const {recommended,newKitchen}=selectCustomerHighlightKitchens(discovery.kitchens,diet,mode);
 const nextOrder=orders[0];
 const notice=latestNotice.status==="fulfilled"?latestNotice.value:null;
 const minutes = indiaMinutes();
 const greeting = minutes < 720 ? "Good morning, {name}" : minutes < 1020 ? "Good afternoon, {name}" : "Good evening, {name}";
 const firstName = user.name.trim().split(/\s+/)[0];
 const canDeliver = discovery.kitchens.some(kitchen => kitchen.canDeliver === true);
 return <main className="dashboard-shell customer-dashboard customer-discovery-home customer-ordering-home"><OfferHero kitchen={recommended} newKitchen={newKitchen} order={nextOrder?{id:nextOrder.id,orderNumber:nextOrder.orderNumber,status:nextOrder.status,kitchenName:nextOrder.kitchen.name,scheduledFor:nextOrder.scheduledFor.toISOString(),href:(nextOrder.productRequest?"/customer/purchases#order-":"/customer/orders#order-")+nextOrder.id,paymentDue:!isCashOrder(nextOrder.policySnapshot)&&nextOrder.paymentStatus==="PENDING"}:null} notice={notice?{title:notice.title,createdAt:notice.createdAt.toISOString()}:null} available={discovery.available} hasPin={discovery.hasDeliveryPin} mode={mode} offer={offer.status==="fulfilled"?offer.value:null} extra={extra.status==="fulfilled"?extra.value:null}/>{params.preview==="menus"&&<KitchenSamples/>}<header className="storefront-entry">
    <div className="neighbourhood-heading">
      <div className="neighbourhood-greeting"><h1><UiText text={firstName ? greeting : "Your neighbourhood"} values={{name:firstName}}/></h1></div>
      <Link className="neighbourhood-address" href="/account/settings#delivery-address">
        <AppIcon name="route"/>
        <div>
          <small><UiText text="Delivery location"/></small>
          <strong><UiText text={discovery.deliveryArea || "Set delivery address"}/></strong>
          <small><UiText text={!discovery.available ? "Delivery availability unavailable" : !discovery.hasDeliveryPin ? "Check delivery availability" : canDeliver ? "Delivery available" : discovery.areaOperational === false ? "Delivery coming soon" : "No nearby meal menus available right now"}/></small>
        </div>
        <span className="address-change"><UiText text={discovery.deliveryArea?"Change":"Set address"}/> <span aria-hidden="true">›</span></span>
      </Link>
    </div>
    <Link className="asap-strip" href="/asap"><AsapWordmark/><span><strong>ASAP Delivery</strong><small><UiText text="Send a tiffin to a home or school"/></small></span><b>→</b></Link>
    <Link className="paustik-earn-strip" href="/account/workspaces"><AppIcon name="pay"/><span><strong><UiText text="Earn with Paustik"/></strong><small><UiText text="Cook at home or deliver nearby"/></small></span><span aria-hidden="true">→</span></Link>
    <nav className="service-shortcuts" aria-label="Choose how to order">
      <Link className="service-weekly service-shortcut-link" href="/customer/dashboard?mode=subscription#customer-discover" aria-current={mode === "subscription" ? "page" : undefined}><AppIcon name="menu"/><UiText text="Subscribe to weekly menus"/><span className="service-shortcut-arrow" aria-hidden="true">→</span></Link>
      <Link className="service-meal" href="/customer/dashboard?mode=once#customer-discover" aria-current={mode === "once" ? "page" : undefined}><AppIcon name="meal"/><UiText text="Order a single meal"/></Link>
      <Link className="service-market service-shortcut-link" href="/customer/marketplace"><AppIcon name="shop"/><UiText text="Paustik Food Store"/><span className="service-shortcut-arrow" aria-hidden="true">→</span></Link>
      <Link className="service-help" href="/help#customer-workspace"><AppIcon name="help"/><UiText text="Help & support"/></Link>
    </nav>
  </header>
  {(orders.length>0||recent.status==="rejected")&&<>
  <section className="customer-recent-orders customer-order-status" id="order-history"><div className="kitchen-section-heading"><div><h2><UiText text="Active orders"/></h2></div><div className="customer-order-toolbar"><Link className="text-link" href="/customer/orders"><UiText text="My orders"/> <span aria-hidden="true">→</span></Link><OrdersRefresh active={orders.length>0}/></div></div>
   {recent.status === "rejected" ? (
     <p role="status"><UiText text="Orders could not load." /> <Link href="/customer/orders"><UiText text="Open your orders to retry →" /></Link></p>
   ) : (
     <ul>
       {orders.slice(0, 2).map(order => (
         <li key={order.id} className="customer-active-order">
           <div className="customer-active-order-main">
             <CustomerOrderTime scheduledFor={order.scheduledFor.toISOString()} /><strong>{order.kitchen.name}</strong>
             <p>{order.items.map(item => item.quantity + " × " + item.mealName).join(", ")}</p>
             <OrderGreeting status={order.status}/>
           </div>
           <div className="customer-active-order-actions">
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

  <p className="workspace-explore-link"><Link className="text-link" href="/account/settings#email-preferences"><UiText text="Email preferences"/> →</Link></p>
 </main>;
}
