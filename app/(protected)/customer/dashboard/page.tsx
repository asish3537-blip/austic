import {PilotCatalogSection} from "@/components/pilot-catalog-section";
import { expireOverdueOrders } from "@/lib/overdue-orders";
import Link from "next/link";
import {requireRole} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {isLocalAuthMode} from "@/lib/local-auth-mode";
import {CustomerDeliveryPin} from "@/components/customer-marketplace-controls";
import {KitchenDiscovery} from "@/components/kitchen-discovery";
import {CustomerPaySummary} from "@/components/customer-pay-summary";
import {CustomerHighlights} from "@/components/customer-highlights";
import {loadCustomerKitchenDiscovery,sampleCustomerKitchens} from "@/lib/customer-kitchens";
import {OrdersRefresh} from "@/components/orders-refresh";
import { CustomerOrderTime } from "@/components/customer-order-time";
import {AppIcon} from "@/components/app-icon";
import {UiText} from "@/components/ui-language";
export default async function CustomerDashboard({searchParams}:{searchParams:Promise<{mode?:string|string[];q?:string|string[]}>}){
 const user=await requireRole("CUSTOMER"),params=await searchParams;
 const mode=params.mode==="subscription"||params.mode==="once"?params.mode:"all";
 if(!isLocalAuthMode())await expireOverdueOrders(user.id);
 const [discovered,recent]=await Promise.allSettled([loadCustomerKitchenDiscovery(user.id),isLocalAuthMode()?Promise.resolve([]):prisma.order.findMany({where:{customerId:user.id,status:{notIn:["DELIVERED","CANCELLED","FAILED"]}},orderBy:{orderedAt:"desc"},take:10,select:{productRequest:{select:{id:true}},id:true,orderNumber:true,status:true,paymentStatus:true,scheduledFor:true,kitchen:{select:{name:true}},items:{select:{mealName:true,quantity:true}}}})]);
 const query=typeof params.q==="string"?params.q.slice(0,100):"";
 const discovery=discovered.status==="fulfilled"?discovered.value:{kitchens:[],hasDeliveryPin:false,deliveryArea:"",available:false};
 const orders=recent.status==="fulfilled"?recent.value:[];
 return <main className="dashboard-shell customer-dashboard customer-discovery-home"><header className="storefront-entry">
    <div className="neighbourhood-heading"><h1><UiText text="Your neighbourhood"/></h1><Link href="/account/settings#delivery-address"><UiText text={discovery.deliveryArea || "Set delivery address"}/></Link></div>
    <details className="neighbourhood-search" open={Boolean(query)}>
      <summary>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5"/>
        </svg>
        <span className="visually-hidden"><UiText text="Search kitchens or meals"/></span>
      </summary>
      <form action="/customer/dashboard#customer-discover" role="search">
        {mode !== "all" && <input type="hidden" name="mode" value={mode}/>}
        <label><UiText text="Search kitchens or meals"/><input type="search" name="q" maxLength={100} defaultValue={query}/></label>
        <button className="button" type="submit"><UiText text="Search"/></button>
      </form>
    </details>
    <nav aria-label="Choose how to order">
      <Link href="/customer/dashboard?mode=once#customer-discover" aria-current={mode === "once" ? "page" : undefined}><AppIcon name="meal"/><UiText text="One-time meals"/></Link>
      <Link href="/customer/dashboard?mode=subscription#customer-discover" aria-current={mode === "subscription" ? "page" : undefined}><AppIcon name="menu"/><UiText text="Meal subscriptions"/></Link>
      <Link href="/customer/marketplace"><AppIcon name="shop"/><UiText text="Homemade products"/></Link>
    </nav>
  </header>
  <aside className="dashboard-banner" aria-label="ASAP Delivery">
    <p><strong><UiText text="ASAP Delivery"/></strong> · <UiText text="Order here and follow rider pickup and drop-off in your orders."/></p>
    <Link className="text-link" href="/asap"><UiText text="Explore ASAP Delivery"/></Link>
  </aside>
  {(orders.length>0||recent.status==="rejected")&&<>
  <section className="customer-recent-orders customer-order-status" id="order-history"><div className="kitchen-section-heading"><div><h2><UiText text="Active orders"/></h2></div><Link className="text-link" href="/customer/orders"><UiText text="All orders & history"/> →</Link><OrdersRefresh active={orders.some(o=>!["DELIVERED","CANCELLED","FAILED"].includes(o.status))}/></div>
   {recent.status === "rejected" ? (
     <p role="status"><UiText text="Orders could not load." /> <Link href="/customer/orders"><UiText text="Open your orders to retry →" /></Link></p>
   ) : (
     <ul>
       {orders.slice(0, 2).map(order => (
         <li key={order.id}>
           <div>
             <strong>{order.kitchen.name}</strong>
             <p>{order.items.map(item => item.quantity + " × " + item.mealName).join(", ")}</p>
             <small>{order.orderNumber}</small>
             <CustomerOrderTime scheduledFor={order.scheduledFor.toISOString()} />
           </div>
           <div>
             <span className="customer-status"><UiText text={order.status.toLowerCase().replaceAll("_", " ")} /></span>
             <Link className="text-link" href={(order.productRequest ? "/customer/purchases#order-" : "/customer/orders#order-") + order.id}>
               <UiText text={order.paymentStatus === "PENDING" ? "Pay & track" : "Track order"} /> →
             </Link>
           </div>
         </li>
       ))}
     </ul>
   )}
  </section>
  </>}



  <CustomerHighlights key={mode} mode={mode}/>
  {!discovery.hasDeliveryPin&&<CustomerDeliveryPin/>}
  <KitchenDiscovery initialQuery={query} key={JSON.stringify([mode,query])} initialMode={mode} kitchens={discovery.kitchens} sampleKitchens={sampleCustomerKitchens()} hasDeliveryPin={discovery.hasDeliveryPin} deliveryArea={discovery.deliveryArea} available={discovery.available}/>
  <PilotCatalogSection compact/>
  <CustomerPaySummary/>

 </main>;
}
