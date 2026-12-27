import {CustomerPaySummary} from "@/components/customer-pay-summary";
import {CustomerCartButton} from "@/components/customer-cart-provider";
import {OrderChoice} from "@/components/order-choice";
import "@/components/order-choice.css";
import {CustomerActiveOrder} from "@/components/customer-active-order";
import {isCashOrder} from "@/lib/cod";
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
import {CustomerMenuHome} from "@/components/customer-menu-home";
import {KitchenAreaCheck} from "@/components/kitchen-area-check";
import {loadCustomerKitchenDiscovery,sampleCustomerKitchens} from "@/lib/customer-kitchens";
import {OrdersRefresh} from "@/components/orders-refresh";
import {AppIcon} from "@/components/app-icon";
import {UiText} from "@/components/ui-language";
import { indiaMinutes } from "@/lib/service-windows";
import {selectCustomerHighlightKitchens} from "@/lib/customer-home-highlights";
import {latestCustomerHomeNotice} from "@/lib/customer-home-data";
export default async function CustomerDashboard({searchParams}:{searchParams:Promise<{preview?:string;mode?:string|string[];q?:string|string[];diet?:string|string[]}>}){
 const user=await requireRole("CUSTOMER"),params=await searchParams;
 const mode=params.mode==="once"?"once":params.mode==="subscription"?"subscription":"all";
 if(!isLocalAuthMode())await expireOverdueOrders(user.id);
 const [discovered,recent,offer,extra,latestNotice]=await Promise.allSettled([loadCustomerKitchenDiscovery(user.id,true),isLocalAuthMode()?Promise.resolve([]):prisma.order.findMany({where:{customerId:user.id,status:{notIn:["DELIVERED","CANCELLED","FAILED"]}},orderBy:[{scheduledFor:"asc"},{id:"asc"}],take:2,select:{productRequest:{select:{id:true}},id:true,status:true,policySnapshot:true,paymentStatus:true,scheduledFor:true,kitchen:{select:{name:true}},items:{select:{mealName:true,quantity:true}}}}),isLocalAuthMode()?null:currentCampaign(user.id),isLocalAuthMode()?[]:otherOffers(),latestCustomerHomeNotice(user.id)]);
 const diet = params.diet === "vegetarian" || params.diet === "non-vegetarian" ? params.diet : "all";
 const query=typeof params.q==="string"?params.q.slice(0,100):"";
 const discovery=discovered.status==="fulfilled"?discovered.value:{kitchens:[],hasDeliveryPin:false,deliveryArea:"",deliveryLabel:"",deliveryCity:"",cityHasKitchens:null,areaOperational:null,postalCode:"",available:false};
 const orders=recent.status==="fulfilled"?recent.value:[];
 const {recommended,newKitchen}=selectCustomerHighlightKitchens(discovery.kitchens,diet,mode);
 const nextOrder=orders[0];
 const notice=latestNotice.status==="fulfilled"?latestNotice.value:null;
 const minutes = indiaMinutes();
 const greeting = minutes < 720 ? "Good morning, {name}" : minutes < 1020 ? "Good afternoon, {name}" : "Good evening, {name}";
 const firstName = user.name.trim().split(/\s+/)[0];
 const canDeliver = discovery.hasDeliveryPin && discovery.kitchens.some(kitchen => kitchen.canDeliver === true);
 return <main className="dashboard-shell customer-dashboard customer-discovery-home customer-ordering-home">
  {params.preview==="practice"?<KitchenDiscovery kitchens={[]} sampleKitchens={sampleCustomerKitchens()} hasDeliveryPin={false} deliveryArea="" available={true}/>:<CustomerMenuHome key={JSON.stringify([mode,query,diet])} kitchens={discovery.kitchens} hasPin={discovery.hasDeliveryPin} available={discovery.available} areaOperational={discovery.areaOperational} deliveryArea={discovery.deliveryArea} initialMode={mode} initialQuery={query} initialDiet={diet}>
  <OfferHero greeting={firstName?{text:greeting,name:firstName}:{text:"Your neighbourhood",name:""}} kitchen={recommended} newKitchen={newKitchen} order={nextOrder?{id:nextOrder.id,items:nextOrder.items,status:nextOrder.status,kitchenName:nextOrder.kitchen.name,scheduledFor:nextOrder.scheduledFor.toISOString(),href:(nextOrder.productRequest?"/customer/purchases#order-":"/customer/orders#order-")+nextOrder.id,paymentDue:!isCashOrder(nextOrder.policySnapshot)&&nextOrder.paymentStatus==="PENDING"}:null} notice={notice?{title:notice.title,createdAt:notice.createdAt.toISOString()}:null} available={discovery.available} hasPin={discovery.hasDeliveryPin} mode={mode} offer={offer.status==="fulfilled"?offer.value:null} extra={extra.status==="fulfilled"?extra.value:null}/>
  </CustomerMenuHome>}
  <CustomerPaySummary/>
    <section className="storefront-entry customer-service-shortcuts">
    <div className="pantry-cart-row">
      <Link className="service-market service-shortcut-link" href="/customer/marketplace"><span className="pantry-art art-3" aria-hidden="true"/><span><UiText text="Paustik Pantry"/><small><UiText text="Pickles, snacks & packaged foods"/></small></span><span className="service-shortcut-arrow" aria-hidden="true">→</span></Link>
      <CustomerCartButton dashboard/>
    </div>
    <nav className="service-shortcuts" aria-label="Choose how to order">
      <Link className="service-meal pk-buy" href="/customer/dashboard?mode=once#customer-discover" aria-current={mode==="once"?"page":undefined}><OrderChoice dashboard/></Link>
      <Link className="service-weekly pk-plan-choice" href="/customer/dashboard?mode=subscription#customer-discover" aria-current={mode==="subscription"?"page":undefined}><OrderChoice plan/></Link>
    </nav>
    <Link className="paustik-earn-strip" href="/account/workspaces"><AppIcon name="pay"/><span><strong><UiText text="Earn with Paustik"/></strong><small><UiText text="Cook at home or deliver nearby"/></small></span><span aria-hidden="true">→</span></Link>
    <Link className="asap-strip" href="/asap"><AsapWordmark/><span><strong>ASAP Delivery</strong><small><UiText text="Send a tiffin to a home or school"/></small></span><b>→</b></Link>
    <Link className="customer-delivery-location" href="/account/settings#delivery-address">
      <AppIcon name="route"/>
      <span><small><UiText text="Delivery location"/></small><strong>{discovery.deliveryLabel&&<>{discovery.deliveryLabel} · </>}{discovery.deliveryArea||<UiText text="Set delivery address"/>}</strong><small><UiText text={canDeliver?"Delivery available":"Check delivery availability"}/></small></span>
      <span className="customer-location-change"><UiText text={discovery.deliveryArea?"Change":"Set address"}/> ›</span>
    </Link>
    <Link className="service-help" href="/help#customer-workspace"><AppIcon name="help"/><UiText text="Help & support"/></Link>
  </section>
  <section className="customer-recent-orders customer-order-status" id="order-history"><div className="kitchen-section-heading"><div><h2><UiText text="Active orders"/></h2></div><div className="customer-order-toolbar"><Link className="text-link" href="/customer/orders#order-history"><UiText text="My orders"/> <span aria-hidden="true">→</span></Link><OrdersRefresh active={orders.length>0}/></div></div>
   {recent.status === "rejected" ? (
     <p role="status"><UiText text="Orders could not load." /> <Link href="/customer/orders"><UiText text="Open your orders to retry →" /></Link></p>
   ) : orders.length ? (
     <ul>
       {orders.slice(0, 2).map(order => (
         <CustomerActiveOrder key={order.id} id={order.id} status={order.status} kitchenName={order.kitchen.name}
           scheduledFor={order.scheduledFor.toISOString()} items={order.items} productOrder={Boolean(order.productRequest)}
           paymentDue={!isCashOrder(order.policySnapshot) && order.paymentStatus === "PENDING"}/>
       ))}
     </ul>
   ) : <p><UiText text="No active orders"/></p>}
  </section>


  {params.preview==="menus"&&<KitchenSamples/>}
  



  <KitchenAreaCheck always available={discovery.available} hasDeliveryPin={discovery.hasDeliveryPin} hasDeliverableKitchen={canDeliver} areaOperational={discovery.areaOperational} deliveryArea={discovery.deliveryArea}/>
 </main>;
}
