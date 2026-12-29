import {CustomerFeedbackSection} from "@/components/workspace-feedback";
import {CustomerHomeShortcuts} from "@/components/customer-home-shortcuts";
import "@/components/order-choice.css";
import {isCashOrder} from "@/lib/cod";
import {KitchenSamples} from "@/components/market-highlights";
import {OfferHero} from "@/components/offer-hero";
import {currentCampaign,otherOffers} from "@/lib/current-campaign";
import { expireOverdueOrders } from "@/lib/overdue-orders";
import {requireRole} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {isLocalAuthMode} from "@/lib/local-auth-mode";
import {canBrowseOrder} from "@/lib/customer-menu-home";
import {KitchenDiscovery} from "@/components/kitchen-discovery";
import {CustomerMenuHome} from "@/components/customer-menu-home";
import {KitchenAreaCheck} from "@/components/kitchen-area-check";
import {loadCustomerKitchenDiscovery,sampleCustomerKitchens} from "@/lib/customer-kitchens";
import { indiaDate,indiaMinutes } from "@/lib/service-windows";
import {selectCustomerHighlightKitchens} from "@/lib/customer-home-highlights";
import {latestCustomerHomeNotice} from "@/lib/customer-home-data";
export default async function CustomerDashboard({searchParams}:{searchParams:Promise<{preview?:string;mode?:string|string[];q?:string|string[];diet?:string|string[]}>}){
 const user=await requireRole("CUSTOMER"),params=await searchParams;
 const mode=params.mode==="once"?"once":params.mode==="subscription"?"subscription":"all";
 if(!isLocalAuthMode())await expireOverdueOrders(user.id);
 const [discovered,recent,offer,extra,latestNotice]=await Promise.allSettled([loadCustomerKitchenDiscovery(user.id,true),isLocalAuthMode()?Promise.resolve([]):prisma.order.findMany({where:{customerId:user.id,status:{notIn:["DELIVERED","CANCELLED","FAILED"]}},orderBy:[{scheduledFor:"asc"},{id:"asc"}],take:8,select:{productRequest:{select:{id:true}},id:true,status:true,policySnapshot:true,paymentStatus:true,scheduledFor:true,kitchen:{select:{name:true}},items:{select:{mealName:true,quantity:true}}}}),isLocalAuthMode()?null:currentCampaign(user.id),isLocalAuthMode()?[]:otherOffers(),latestCustomerHomeNotice(user.id)]);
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
 const canDeliver = discovery.kitchens.some(kitchen => canBrowseOrder(kitchen,discovery.hasDeliveryPin));
 return <main className="dashboard-shell customer-dashboard customer-discovery-home customer-ordering-home">
  {params.preview==="practice"?<KitchenDiscovery kitchens={[]} sampleKitchens={sampleCustomerKitchens()} hasDeliveryPin={false} deliveryArea="" available={true}/>:<CustomerMenuHome key={JSON.stringify([mode,query,diet])} kitchens={discovery.kitchens} hasPin={discovery.hasDeliveryPin} available={discovery.available} areaOperational={discovery.areaOperational} deliveryArea={discovery.deliveryArea} initialMode={mode} initialQuery={query} initialDiet={diet} offer={offer.status==="fulfilled"?offer.value:null} today={indiaDate()} orderUpdates={orders.map(order=>({id:order.id,items:order.items,status:order.status,kitchenName:order.kitchen.name,scheduledFor:order.scheduledFor.toISOString(),href:(order.productRequest?"/customer/purchases#order-":"/customer/orders#order-")+order.id,paymentDue:!isCashOrder(order.policySnapshot)&&order.paymentStatus==="PENDING"}))} shortcuts={<CustomerHomeShortcuts offer={offer.status==="fulfilled"?offer.value:null} extra={extra.status==="fulfilled"?extra.value:null}/>}>
  <OfferHero sharedBackdrop kitchenCount={discovery.kitchens.filter(k=>canBrowseOrder(k,discovery.hasDeliveryPin)).length} greeting={firstName?{text:greeting,name:firstName}:{text:"Your neighbourhood",name:""}} kitchen={recommended} newKitchen={newKitchen} order={nextOrder?{id:nextOrder.id,items:nextOrder.items,status:nextOrder.status,kitchenName:nextOrder.kitchen.name,scheduledFor:nextOrder.scheduledFor.toISOString(),href:(nextOrder.productRequest?"/customer/purchases#order-":"/customer/orders#order-")+nextOrder.id,paymentDue:!isCashOrder(nextOrder.policySnapshot)&&nextOrder.paymentStatus==="PENDING"}:null} notice={notice?{title:notice.title,createdAt:notice.createdAt.toISOString()}:null} available={discovery.available} hasPin={discovery.hasDeliveryPin} postcodeCoverage={canDeliver&&!discovery.hasDeliveryPin} mode={mode} offer={offer.status==="fulfilled"?offer.value:null} />
  </CustomerMenuHome>}
  {params.preview==="menus"&&<KitchenSamples/>}
  



  <KitchenAreaCheck always available={discovery.available} hasDeliveryPin={discovery.hasDeliveryPin} hasDeliverableKitchen={canDeliver} areaOperational={discovery.areaOperational} deliveryArea={discovery.deliveryArea} postalCode={discovery.postalCode}/>
 <CustomerFeedbackSection/>
 </main>;
}
