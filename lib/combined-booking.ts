import {savedAddressOrder} from "@/lib/saved-address-identity";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import type { SessionUser } from "@/lib/auth";
import { checkoutFunds } from "@/lib/pilot-wallet";
import { lockWallet, mealDeliveryInstant, mealPriceAllowed, CUSTOMER_DELIVERY_RADIUS_METERS, CANCELLATION_CUTOFF_HOURS, CANCELLATION_OPERATION_FEE_INR } from "@/lib/marketplace-rules";
import { customerDeliveryDistance } from "@/lib/customer-service-area";
import { deliveryPhone } from "@/lib/order-calling";
import { sameWorkspaceIdentity } from "@/lib/role-workspace-policy";
import { configuredKitchenFee, promotionalKitchenSnapshot } from "@/lib/kitchen-delivery-policy";
import { CheckoutError, inputHash, validateCoupon } from "@/lib/checkout-pricing";
import { foodOnlyPrice } from "@/lib/menu-price";
import { splitFood } from "@/lib/settlement";
import { componentsAllowed, slotAllowed, DELIVERY_WINDOW_POLICY, nextProductDelivery, validProductSlot } from "@/lib/service-windows";
import { availableProduct, assertProductArea, assertProductSlot, productInclude, productTerms, type LoadedProduct } from "@/lib/food-marketplace";
import { DEFAULT_DISPATCH } from "@/lib/dispatch-rules";
import { hasOnlineCourier, NO_COURIER_MESSAGE } from "@/lib/delivery-availability";
import { orderCommissionPolicy } from "@/lib/order-commission";
import type {Prisma} from "@/app/generated/prisma/client";
import {quoteMealRequest} from "./combined-cart-pricing";
import {weeklyCheckoutAvailable,weeklyCheckoutMode} from "./weekly-payment";
import {participantWindow} from "./meal-dispatch-day";
import {weeklyMealSchedule} from "./weekly-meal-schedule";
import {availableCheckoutOffers} from "./checkout-offers";
import {stageFor} from "./delivery-promos";
import {codProvider,qrPlanPolicy,singleMealCodPolicy} from "./cod";
import {payLaterSelectionAllowed,planPayLaterEnabled,payLaterTripFee,PAY_LATER_TRIP_FEE_PAISE} from "./pay-later";

type Tx=Prisma.TransactionClient;
const selection=z.object({
 serviceWallet:z.literal(true).optional(),addressId:z.string().uuid().optional(),wallet:z.boolean(),mode:z.enum(["prepaid","delivery"]),
 coupon:z.string().trim().max(40).toUpperCase(),
 lines:z.array(z.object({id:z.string().uuid(),kind:z.enum(["meal","product"]).optional(),quantity:z.number().int().min(1).max(100),plan:z.boolean(),scheduledFor:z.iso.datetime().optional()}).strict().refine(l=>l.kind==="product"?!l.plan:l.quantity<=5&&!l.scheduledFor,"Invalid cart line.")).min(1).max(50)
}).strict();
export const bookingAction=z.discriminatedUnion("action",[
 z.object({action:z.literal("quote"),selection}),
 z.object({action:z.literal("reserve"),selection,revision:z.string().length(64),id:z.string().uuid()}),
 z.object({action:z.literal("pay"),selection,revision:z.string().length(64),id:z.string().uuid()}),
 z.object({action:z.literal("request"),selection,revision:z.string().length(64),id:z.string().uuid()}),
 z.object({action:z.enum(["accept","decline","withdraw","place","payRequest"]),id:z.string().uuid()})
]);
type Selection=z.infer<typeof selection>;
function requireThat(ok:unknown,message:string):asserts ok{if(!ok)throw new CheckoutError(message);}
export function bookingEnabled(){
 // Never replace the working cart when a deployment lacks the matching merchant setup.
 if(!weeklyCheckoutAvailable())return false;
 if(process.env.VERCEL_ENV==="production")return weeklyCheckoutMode()==="live"&&process.env.PAUSTIK_COMBINED_MEALS==="1";
 return weeklyCheckoutMode()==="test"&&(process.env.PAUSTIK_COMBINED_MEALS==="1"||process.env.VERCEL_ENV==="preview");
}

async function resolve(tx:Tx,user:SessionUser,x:Selection){
 const pod=x.mode==="delivery";
 requireThat(!pod||payLaterSelectionAllowed(x.lines,planPayLaterEnabled()),"Pay later is unavailable for this selection. Choose Pay now.");
 requireThat(!x.serviceWallet||(!pod&&process.env.PAUSTIK_ORDER_WALLET_REFUNDS==="true"),"Review the refund destination again.");
 requireThat(!pod||!x.wallet,"Choose wallet credit with prepaid checkout only.");
 requireThat(weeklyCheckoutAvailable(user.email),"Online checkout is unavailable.");
 const address=await tx.address.findFirst({where:{userId:user.id,id:x.addressId},orderBy:savedAddressOrder});
 requireThat(address&&address.latitude!=null&&address.longitude!=null&&deliveryPhone(address.phone),"Choose a verified address and phone number.");
 const lines=[...x.lines].sort((a,b)=>(a.kind??"meal").localeCompare(b.kind??"meal")||a.id.localeCompare(b.id));
 const mealLines=lines.filter(l=>l.kind!=="product"),productLines=lines.filter(l=>l.kind==="product");
 requireThat(!pod||!productLines.length,"Use prepaid checkout for a mixed Pantry order.");
 const menus=await tx.menu.findMany({where:{id:{in:mealLines.map(l=>l.id)}},include:{meal:true,cycle:true,kitchen:{include:{mother:{include:{user:true}}}}},orderBy:{id:"asc"}});
 const products=await tx.foodProduct.findMany({where:{id:{in:productLines.map(l=>l.id)}},include:productInclude,orderBy:{id:"asc"}});
 requireThat(menus.length===mealLines.length&&products.length===productLines.length,"Remove duplicate or unavailable items.");
 const productById=new Map(products.map(p=>["product:"+p.id,p]));
 if(productLines.length){
  const active=await tx.productRequest.count({where:{customerId:user.id,productId:{in:productLines.map(l=>l.id)},orderId:null,status:{in:["KITCHEN_REVIEW","CUSTOMER_CONFIRM"]},expiresAt:{gt:new Date()}}});
  requireThat(!active,"Finish or cancel the existing Pantry request before adding it to a new booking.");
 }
 const normalizedProductLines:typeof productLines=[];
 const plans=new Map<string,Set<string>>();
 for(const m of menus.filter(m=>mealLines.some(l=>l.id===m.id&&l.plan))){
  const key=m.kitchenId+":"+m.mealPeriod;
  const dates=plans.get(key)??new Set<string>();
  requireThat(!dates.has(m.serviceDate.toISOString()),"Choose only one plan dish per date and meal period.");
  dates.add(m.serviceDate.toISOString());plans.set(key,dates);
 }
 for(const dates of plans.values())requireThat(dates.size>=3&&dates.size<=7,"Choose 3–7 days per plan.");
 const byId=new Map(menus.map(m=>[m.id,m]));
 const checked=new Set<string>();
 const deadlines:number[]=[];
 const resolved:import("./combined-cart-pricing").ResolvedCartLine[]=[];
 for(const line of mealLines){
  const m=byId.get(line.id)!;
  const k=m.kitchen;
  if(!checked.has(k.id)){
   requireThat(k.verificationStatus==="APPROVED"&&k.mother.verificationStatus==="APPROVED"&&k.isAcceptingOrders&&k.mother.user.status==="ACTIVE"&&k.mother.user.role==="MOTHER"&&!sameWorkspaceIdentity(user,k.mother.user),"Kitchen is unavailable.");
   requireThat(await hasOnlineCourier(k,tx),NO_COURIER_MESSAGE);
   checked.add(k.id);
  }
  const meters=customerDeliveryDistance(address,k);
  requireThat(meters!=null&&Number.isFinite(meters)&&meters<=CUSTOMER_DELIVERY_RADIUS_METERS,"Delivery unavailable for this address.");
  const stock=line.plan||m.meal.oneTimeOnly?m.stockCount:m.releasedSingleServings;
  requireThat(m.isAvailable&&m.meal.isAvailable&&m.cycle.status==="PUBLISHED"&&(!line.plan||!m.meal.oneTimeOnly)&&stock>=line.quantity,"A dish is no longer available. Review your cart.");
  requireThat(slotAllowed(m.mealPeriod,m.deliveryTime)&&(m.meal.oneTimeOnly||componentsAllowed(m.mealPeriod,m.meal.components)&&mealPriceAllowed(m.meal.tier,Number(m.meal.price),m.mealPeriod,m.meal.kitchenNet==null?null:Number(m.meal.kitchenNet))),"A menu needs updating.");
  const scheduledFor=mealDeliveryInstant(m.serviceDate,m.deliveryTime);
  deadlines.push(line.plan?weeklyMealSchedule(scheduledFor,k.weeklyCookingLeadMinutes).paymentDueAt.getTime():scheduledFor.getTime()-1800000);
  resolved.push({key:m.id,kind:"meal" as const,planId:line.plan?k.id:undefined,kitchenId:k.id,addressId:address.id,
   scheduledFor,quantity:line.quantity,unitFoodPaise:Math.round(foodOnlyPrice(m.meal)*100),distanceMeters:meters,
   configuredDeliveryPaise:configuredKitchenFee(k,meters/1000)??null,includesDelivery:m.meal.kitchenNet!=null});
 }
 // Preserve explicit product slots; when unspecified, prefer a compatible meal
 // trip or a shared published preparation window at the same kitchen.
 const now=new Date();
 const prep=(p:LoadedProduct)=>p.preparationMode==="READY"?0:p.preparationMinutes;
 const compatible=(p:LoadedProduct,d:Date)=>validProductSlot(d,prep(p),now)&&(p.preparationMode!=="READY"||p.readyUntil!==null&&d<=p.readyUntil);
 const sharedSlots=new Map<string,Date>();
 for(const k of new Set(products.map(p=>p.meal.kitchenId))){
  const peers=products.filter(p=>p.meal.kitchenId===k&&productLines.some(l=>l.id===p.id&&!l.scheduledFor));
  if(!peers.length)continue;
  const preferred=[...resolved.filter(l=>l.kitchenId===k).map(l=>l.scheduledFor),...productLines.filter(l=>l.scheduledFor&&productById.get("product:"+l.id)?.meal.kitchenId===k).map(l=>new Date(l.scheduledFor!))].sort((a,b)=>a.getTime()-b.getTime()).find(d=>peers.every(p=>compatible(p,d)));
  const readyDeadlines=peers.filter(p=>p.preparationMode==="READY").map(p=>p.readyUntil?.getTime()??0);
  const readyUntil=readyDeadlines.length?new Date(Math.min(...readyDeadlines)):null;
  const shared=preferred??nextProductDelivery(Math.max(...peers.map(prep)),readyUntil,now);
  if(shared)sharedSlots.set(k,shared);
 }
 for(const line of productLines){
  const p=productById.get("product:"+line.id)!,k=p.meal.kitchen;
  requireThat(availableProduct(p,now)&&line.quantity>=p.minimumQuantity&&line.quantity<=p.stockCount&&!sameWorkspaceIdentity(user,k.mother.user),"A Pantry item is no longer available. Review your cart.");
  assertProductArea(p,address);
  if(!checked.has(k.id)){requireThat(await hasOnlineCourier(k,tx),NO_COURIER_MESSAGE);checked.add(k.id);}
  const meters=customerDeliveryDistance(address,k);
  requireThat(meters!=null&&Number.isFinite(meters)&&meters<=CUSTOMER_DELIVERY_RADIUS_METERS,"Delivery unavailable for this address.");
  const slot=line.scheduledFor?new Date(line.scheduledFor):sharedSlots.get(k.id)??resolved.filter(l=>l.kitchenId===k.id).map(l=>l.scheduledFor).find(d=>compatible(p,d))??nextProductDelivery(prep(p),p.preparationMode==="READY"?p.readyUntil:null,now);
  requireThat(slot,"No compatible Pantry delivery slot is available.");
  assertProductSlot(p,slot,now);
  deadlines.push(slot.getTime()-(prep(p)+30)*60000);
  resolved.push({key:"product:"+p.id,kind:"product",kitchenId:k.id,addressId:address.id,scheduledFor:slot,quantity:line.quantity,unitFoodPaise:Math.round(Number(p.meal.price)*100),distanceMeters:meters,configuredDeliveryPaise:configuredKitchenFee(k,meters/1000)??null});
  normalizedProductLines.push({...line,scheduledFor:slot.toISOString()});
 }
 const normalizedLines=[...mealLines,...normalizedProductLines];
 const deadline=Math.min(...deadlines);
 requireThat(deadline>Date.now(),"A menu closed for booking. Choose a later slot.");
 const firstOrderEligible=await tx.order.count({where:{customerId:user.id,status:{notIn:["CANCELLED","FAILED"]}}})===0;
 const dispatch=productLines.length?await tx.dispatchPolicy.findUnique({where:{id:"pilot"}}):null;
 const dispatchPolicy=dispatch?{...dispatch,baseFee:Number(dispatch.baseFee),includedKm:Number(dispatch.includedKm),perKm:Number(dispatch.perKm),maximumFee:Number(dispatch.maximumFee)}:DEFAULT_DISPATCH;
 const base=quoteMealRequest(resolved,{firstOrderEligible,dispatchPolicy});
 const promo=await validateCoupon(tx,user.id,x.coupon,base.subtotalPaise/100,base.deliveryPaise/100);
 requireThat(!promo||promo.discount>0,"This coupon does not reduce the current order.");
 const deliveryCoupon=!!promo&&(promo.coupon.kind==="DELIVERY"||!!stageFor(promo.coupon.kind));
 const funds=x.wallet?await checkoutFunds(tx,user.id):{available:0,review:false};
 requireThat(!funds.review,"Wallet balance needs review.");
 const quote=quoteMealRequest(resolved,{firstOrderEligible,dispatchPolicy,availableCreditPaise:Math.round(100*funds.available),
  discount:promo?{basis:deliveryCoupon?"delivery":"food",paise:Math.round(promo.discount*100)}:undefined});
 requireThat(quote.groups.length<=50&&(!quote.amountDuePaise||quote.amountDuePaise>=100)&&
  (!quote.amountDuePaise||quote.groups.every(g=>g.amountDuePaise>0)),"Choose a smaller order or turn off wallet credit.");
 const extra=payLaterTripFee(x.mode);
 const kitchenFor=(l:typeof resolved[number])=>l.kind==="product"?productById.get(l.key)!.meal.kitchen:byId.get(l.key)!.kitchen;
 const trips=quote.groups.map(g=>{
  const k=kitchenFor(g.lines[0]);
  return {owner:k.mother.userId,kitchen:k.name,slot:g.scheduledFor,
   meals:g.lines.map(l=>l.quantity+" × "+(l.kind==="product"?productById.get(l.key)!.meal.name:byId.get(l.key)!.meal.name)),
   items:g.lines.map(l=>({name:l.kind==="product"?productById.get(l.key)!.meal.name:byId.get(l.key)!.meal.name,kind:l.kind,quantity:l.quantity,unitPaise:l.unitFoodPaise,linePaise:l.quantity*l.unitFoodPaise})),
   food:g.foodPaise,delivery:g.deliveryPaise,fee:g.platformPaise,discount:g.discountPaise,due:g.amountDuePaise+extra};
 });
 const owners=[...new Set(trips.map(t=>t.owner))];
 const summary={trips,food:quote.subtotalPaise,delivery:quote.deliveryPaise,platform:quote.platformPaise,
  wallet:quote.walletAppliedPaise,discount:quote.discountPaise,extra:extra*trips.length,mode:x.mode,
  total:quote.totalPaise+extra*trips.length,due:quote.amountDuePaise+extra*trips.length};
 const revision=inputHash({...(x.serviceWallet?{serviceWallet:true}:{}),lines:normalizedLines,summary,address:[address.id,address.addressLine1,address.pinCode,address.latitude,address.longitude,address.phone],
  terms:menus.map(m=>[m.mealId,m.meal.kitchenNet,m.meal.category,m.meal.allergens,m.kitchen.ownFleet]),...(products.length?{products:products.map(p=>[p.id,productTerms(p),p.meal.kitchen.ownFleet])}:{}),coupon:promo?.coupon.id,deadline,mode:weeklyCheckoutMode()});
 return {address,owners,byId,productById,kitchenFor,normalizedLines,deadline,summary,revision,quote,promo,deliveryCoupon};
}

type Resolved=Awaited<ReturnType<typeof resolve>>;
type Summary=Resolved["summary"];
const publicSummary=(s:Summary)=>({...s,trips:s.trips.map(t=>({kitchen:t.kitchen,meals:t.meals,items:t.items,slot:t.slot,food:t.food,delivery:t.delivery,fee:t.fee,discount:t.discount,due:t.due}))});
async function materialize(tx:Tx,user:SessionUser,id:string,x:Selection,r:Resolved,direct=false){
 const pod=x.mode==="delivery",test=weeklyCheckoutMode()==="test";
 const planQr=pod&&x.lines.some(l=>l.plan&&l.kind!=="product");
 const deadline=new Date(Math.min(r.deadline,Date.now()+7200000));
 const groups=r.quote.groups;
 const policy={combinedMealVersion:1,serviceWallet:x.serviceWallet===true,directPrepay:direct&&!pod,includesMealPlan:x.lines.some(l=>l.plan),bookingId:id,providerMode:test?"test":"live",
   ...(pod?{...singleMealCodPolicy,...(planQr?qrPlanPolicy:{}),qrOnly:true,collectionFeePaise:PAY_LATER_TRIP_FEE_PAISE}:{fullPlanPaymentVersion:1,reservationMinutes:120,planPaymentDeadline:deadline.toISOString()})};
 const walletOnly=!pod&&!r.quote.amountDuePaise;
 // Same lock namespace as ordinary Pantry checkout and stock restoration.
 for(const p of [...r.productById.values()].sort((a,b)=>a.id.localeCompare(b.id)))await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"product:"+p.id},0))`;
 if(!pod||planQr){
  const plan=await tx.mealPlan.create({data:{name:"Order · "+id.slice(0,8).toUpperCase(),description:"Combined cart booking",cadence:"WEEKLY",mealCount:groups.length,price:r.summary.total/100,currency:"INR"}});
  await tx.subscription.create({data:{id,customerId:user.id,mealPlanId:plan.id,kitchenId:r.owners.length===1?groups[0].kitchenId:null,
   startsAt:new Date(groups[0].scheduledFor),endsAt:new Date(groups[groups.length-1].scheduledFor),
   weeklyDays:groups.map(g=>new Date(g.scheduledFor).toLocaleDateString("en-US",{weekday:"long",timeZone:"Asia/Kolkata"})),
   cancellationCutoffHours:CANCELLATION_CUTOFF_HOURS,cancellationOperationFee:CANCELLATION_OPERATION_FEE_INR,
   preferences:{menuIds:x.lines.filter(l=>l.kind!=="product").map(l=>l.id),renewal:"MANUAL"},policySnapshot:{...policy,dailyPlatformFeesINR:groups.map(g=>g.platformPaise/100),dailyDeliveryFeesINR:groups.map(g=>g.deliveryPaise/100)}}});
 }
 const orderIds:string[]=[];
 for(const g of groups){
  const k=r.kitchenFor(g.lines[0]);
  const productOnly=g.lines.every(l=>l.kind==="product");
  const items:Prisma.OrderItemUncheckedCreateWithoutOrderInput[]=[];
  let legacy=0,net=0,commission=0;
  for(const l of g.lines){
   if(l.kind==="product"){
    const quoted=r.productById.get(l.key)!;
    const p=await tx.foodProduct.findUniqueOrThrow({where:{id:quoted.id},include:productInclude});
    requireThat(availableProduct(p)&&productTerms(p)===productTerms(quoted)&&p.meal.kitchenId===k.id&&l.quantity>=p.minimumQuantity&&p.stockCount>=l.quantity,"Pantry availability changed. No payment was taken.");
    assertProductSlot(p,new Date(g.scheduledFor));assertProductArea(p,r.address);
    const held=await tx.foodProduct.updateMany({where:{id:p.id,isActive:true,stockCount:{gte:l.quantity},meal:{isAvailable:true,price:p.meal.price},OR:[{preparationMode:"MADE_TO_ORDER"},{readyUntil:{gte:new Date(g.scheduledFor)}}]},data:{stockCount:{decrement:l.quantity}}});
    requireThat(held.count===1,"A Pantry item sold out. No payment was taken.");
    const gross=l.quantity*l.unitFoodPaise;legacy+=gross;
    items.push({mealId:p.mealId,mealName:p.meal.name,quantity:l.quantity,unitPrice:l.unitFoodPaise/100,lineTotal:gross/100,dietarySnapshot:{productId:p.id,unit:p.unitLabel,ingredients:p.meal.ingredients,allergens:p.meal.allergens,storage:p.storageInstructions,shelfLifeHours:p.shelfLifeHours,readyUntil:p.readyUntil?.toISOString()??null,category:p.meal.category}});
    continue;
   }
   const m=r.byId.get(l.key)!;
   const fromStock=!!l.planId||m.meal.oneTimeOnly;
   const deferred=!pod&&!walletOnly;
   if(!deferred){
   const held=await tx.menu.updateMany({where:{id:m.id,kitchenId:k.id,serviceDate:m.serviceDate,deliveryTime:m.deliveryTime,
    isAvailable:true,cycle:{status:"PUBLISHED"},meal:{id:m.mealId,isAvailable:true,price:m.meal.price,kitchenNet:m.meal.kitchenNet,oneTimeOnly:m.meal.oneTimeOnly},
    ...(fromStock?{stockCount:{gte:l.quantity}}:{releasedSingleServings:{gte:l.quantity}})},
    data:fromStock?{stockCount:{decrement:l.quantity}}:{releasedSingleServings:{decrement:l.quantity}}});
   requireThat(held.count===1,"Stock changed. No payment was taken.");
   }
   const gross=l.quantity*l.unitFoodPaise;
   if(m.meal.kitchenNet==null)legacy+=gross;
   else{const n=Math.round(Number(m.meal.kitchenNet)*100)*l.quantity;net+=n;commission+=Math.max(0,gross-n);}
   items.push({mealId:m.mealId,mealName:m.meal.name,quantity:l.quantity,unitPrice:l.unitFoodPaise/100,lineTotal:gross/100,
    dietarySnapshot:{menuId:m.id,category:m.meal.category,components:m.meal.components,allergens:m.meal.allergens,mealPeriod:m.mealPeriod,
      ...(deferred?{pendingMealStock:true,stockDate:m.serviceDate.toISOString(),stockTime:m.deliveryTime}:{}),
      bookingStock:fromStock?"stock":"released",releasedWeeklyServing:!fromStock}});
  }
  if(legacy){const split=splitFood(legacy/100);net+=split.kitchenNetPaise;commission+=split.kitchenCommissionPaise;}
  const settlement=promotionalKitchenSnapshot({kitchenNetPaise:net,kitchenCommissionPaise:commission},g.distanceMeters/1000,
    (g.deliveryPaise-(r.deliveryCoupon?g.discountPaise:0))/100,g.configuredDeliveryPaise,productOnly,g.fare);
  const surcharge=payLaterTripFee(x.mode);
  const orderNumber=(test&&!pod?"TEST-LIFE-":productOnly?"PP-":"PS-")+id.slice(0,8).toUpperCase()+"-"+randomUUID().slice(0,8).toUpperCase();
  const order=await tx.order.create({data:{orderNumber,customerId:user.id,kitchenId:k.id,motherId:k.motherId,addressId:r.address.id,ownFleet:k.ownFleet,
   subscriptionId:pod&&!planQr?null:id,scheduledFor:new Date(g.scheduledFor),weeklyPaymentDueAt:pod?null:!g.lines.some(l=>l.planId)?deadline:weeklyMealSchedule(new Date(g.scheduledFor),k.weeklyCookingLeadMinutes).paymentDueAt,
   status:(pod||walletOnly)&&!direct?"CONFIRMED":"ORDER_PLACED",paymentStatus:walletOnly?"CAPTURED":"PENDING",
   subtotal:g.foodPaise/100,deliveryFee:g.deliveryPaise/100,discountAmount:g.discountPaise/100,taxAmount:0,
   totalAmount:(g.totalPaise+surcharge)/100,currency:"INR",
   policySnapshot:{...policy,...DELIVERY_WINDOW_POLICY,...orderCommissionPolicy,...settlement,
     ...(productOnly?{kind:"PRODUCT"}:{}),platformFeePaise:g.platformPaise,couponCode:x.coupon,groupedCheckout:true,groupedDeliveryPaise:g.fare.groupingSurchargePaise,
     cutoffHours:CANCELLATION_CUTOFF_HOURS,operationFeeINR:CANCELLATION_OPERATION_FEE_INR},
   items:{create:items},
   ...(!walletOnly?{payments:{create:{provider:pod?codProvider:"not_configured",status:"PENDING",amount:(g.amountDuePaise+surcharge)/100,currency:"INR"}}}:{}),
   events:{create:{actorUserId:user.id,status:(pod||walletOnly)&&!direct?"CONFIRMED":"ORDER_PLACED",detail:pod?"QR payment required before handover.":walletOnly?"Paid by wallet.":direct?"Awaiting verified payment.":"Kitchen accepted. Awaiting full payment."}}
  }});
  orderIds.push(order.id);
  // Product-only trips preserve the existing Pantry classification marker.
  // Do not mark the marker confirmed until the combined payment is captured.
  if(productOnly){
   const first=g.lines[0],p=r.productById.get(first.key)!;
   await tx.productRequest.create({data:{customerId:user.id,productId:p.id,addressId:r.address.id,orderId:order.id,quantity:first.quantity,status:walletOnly?"CONFIRMED":"BOOKING_PENDING",scheduledFor:new Date(g.scheduledFor),expiresAt:deadline,unitPrice:p.meal.price,deliveryFee:g.deliveryPaise/100,snapshot:{directCheckout:true,groupedCheckout:true,bookingId:id,terms:productTerms(p),name:p.meal.name,unit:p.unitLabel,items:items.map(i=>({name:i.mealName,quantity:i.quantity,unitPrice:Number(i.unitPrice),lineTotal:Number(i.lineTotal)}))},history:[{role:"CUSTOMER",action:walletOnly?"CHECKOUT":"BOOKING_HELD",at:new Date().toISOString(),deliveryAt:g.scheduledFor}]}});
  }
  if(g.walletAppliedPaise)await tx.walletLedgerEntry.create({data:{orderId:order.id,userId:user.id,subscriptionId:id,direction:"DEBIT",amount:g.walletAppliedPaise/100,
   reference:"subscription:"+id+":order:"+order.id,description:"Meal order "+orderNumber}});
  const window=participantWindow(new Date()),slot=new Date(g.scheduledFor);
  if((pod||walletOnly)&&(!planQr||slot>window.gt&&slot<window.lt&&slot<=window.lte))await tx.notification.create({data:{userId:k.mother.userId,entityId:order.id,kind:"ORDER",emailPending:false,
   title:planQr?"Upcoming meal preparation":pod?"QR payment on delivery":"Paid meal order",body:(planQr?"QR payment required at handover · ":"")+orderNumber+" · "+items.map(i=>i.quantity+" × "+i.mealName).join(", ")}});
 }
 if(r.promo)await tx.couponRedemption.create({data:{couponId:r.promo.coupon.id,customerId:user.id,amount:r.quote.discountPaise/100,orderIds}});
 await tx.mealBooking.update({where:{id},data:{status:"PLACED"}});
 await tx.notification.create({data:{userId:user.id,entityId:id,kind:"MEAL_PLAN",emailPending:false,
  title:pod?"Pay on delivery":walletOnly?"Meal order paid":"Payment ready",body:"Order "+id.slice(0,8).toUpperCase()+" · "+groups.length+" deliveries"}});
 return {id,status:"PLACED",orderIds,pay:!pod&&!walletOnly};
}

export async function changeBooking(tx:Tx,user:SessionUser,a:z.infer<typeof bookingAction>){
 requireThat(user.status==="ACTIVE"&&bookingEnabled(),"Meal requests are unavailable.");
 if(a.action==="quote"||a.action==="request"||a.action==="pay"||a.action==="reserve"){
  requireThat(user.role==="CUSTOMER","Customer sign-in required.");
  await lockWallet(tx,user.id);
  if(a.action!=="quote"){
   if(a.action==="reserve")requireThat(a.selection.mode==="delivery"&&payLaterSelectionAllowed(a.selection.lines,planPayLaterEnabled()),"Choose an eligible meal for Pay later.");
   if(a.action==="pay")requireThat(a.selection.mode==="prepaid","Choose prepaid checkout.");
   const prior=await tx.mealBooking.findUnique({where:{id:a.id}});
   if(prior){requireThat(prior.customerId===user.id&&prior.revision===a.revision,"Refresh your request.");if(a.action!=="request")requireThat(prior.status==="PLACED","Finish the existing request first.");return {id:prior.id,status:prior.status,replayed:true};}
  }
  if(a.selection.mode==="delivery")requireThat(a.action==="quote"||a.action==="reserve","Choose Pay later to reserve a meal.");
  const r=await resolve(tx,user,a.selection);
  if(a.action==="quote")return {revision:r.revision,addressId:r.address.id,address:r.address.label+" · "+r.address.locality+" "+r.address.pinCode,summary:publicSummary(r.summary),offers:await availableCheckoutOffers(tx,user.id,r.summary.food/100,r.summary.delivery/100),selection:{...a.selection,addressId:r.address.id,lines:r.normalizedLines}};
  requireThat(a.revision===r.revision,"The bill changed. Review it again.");
  const duplicate=await tx.mealBooking.findFirst({where:{customerId:user.id,revision:r.revision,status:{in:["REQUESTED","ACCEPTED"]},expiresAt:{gt:new Date()}}});
  if(duplicate&&a.action!=="request")throw new CheckoutError("Finish or cancel your existing request first.");
  if(duplicate)return {id:duplicate.id,status:duplicate.status};
  requireThat(!await tx.mealBooking.findFirst({where:{customerId:user.id,status:{in:["REQUESTED","ACCEPTED"]},expiresAt:{gt:new Date()}}}),"Finish or cancel your current request first.");
  if(a.action!=="request"){
   const held=await tx.mealBooking.findFirst({where:{customerId:user.id,revision:r.revision,status:"PLACED",...(a.selection.mode==="delivery"&&a.selection.lines.some(l=>l.plan)?{}:{expiresAt:{gt:new Date()}})},orderBy:{createdAt:"desc"},select:{id:true}});
   if(held&&await tx.order.findFirst({where:{OR:[{subscriptionId:held.id},{policySnapshot:{path:["bookingId"],equals:held.id}}],customerId:user.id,paymentStatus:{in:["PENDING","AUTHORIZED"]},status:{notIn:["CANCELLED","FAILED"]}},select:{id:true}}))
    throw new CheckoutError("Payment already pending. Continue from your cart.");
  }
  const id=a.id;
  await tx.mealBooking.create({data:{id,customerId:user.id,owners:r.owners,revision:r.revision,selection:{...a.selection,addressId:r.address.id,lines:r.normalizedLines},
    summary:r.summary,expiresAt:new Date(Math.min(r.deadline,Date.now()+7200000))}});
  if(a.action!=="request")return materialize(tx,user,id,a.selection,r,true);
  await tx.notification.createMany({data:r.owners.map(userId=>({userId,entityId:id,kind:"ORDER",emailPending:false,title:"Meal request",body:"Review portions and delivery times in your kitchen."}))});
  return {id,status:"REQUESTED"};
 }
 await tx.$queryRaw`SELECT id FROM paustik_marketplace.meal_bookings WHERE id=${a.id}::uuid FOR UPDATE`;
 const row=await tx.mealBooking.findUnique({where:{id:a.id}});
 requireThat(row,"Request unavailable.");
 if(a.action==="place"||a.action==="withdraw"||a.action==="payRequest"){
  requireThat(user.role==="CUSTOMER"&&row.customerId===user.id,"Request unavailable.");
  if(row.status==="PLACED")return {id:row.id,status:"PLACED"};
  requireThat(["REQUESTED","ACCEPTED"].includes(row.status)&&row.expiresAt>new Date(),"Request closed.");
  if(a.action==="withdraw"){
   await tx.mealBooking.update({where:{id:row.id},data:{status:"WITHDRAWN"}});
   return {id:row.id,status:"WITHDRAWN"};
  }
  const approved=row.status==="ACCEPTED"&&row.owners.every(o=>row.accepted.includes(o));
  requireThat(approved||a.action==="payRequest","Awaiting kitchen acceptance.");
  await lockWallet(tx,user.id);
  const x=selection.parse(row.selection),r=await resolve(tx,user,x);
  requireThat(row.revision===r.revision&&row.expiresAt>new Date(),"The bill or availability changed. Cancel the request and review again.");
  if(a.action==="payRequest")requireThat(x.mode==="prepaid","Use the original delivery confirmation.");
  return materialize(tx,user,row.id,x,{...r,deadline:Math.min(r.deadline,row.expiresAt.getTime())},!approved);
 }
 requireThat(user.role==="MOTHER"&&row.owners.includes(user.id),"Request unavailable.");
 if(row.accepted.includes(user.id))return {id:row.id,status:row.status};
 requireThat(row.status==="REQUESTED"&&row.expiresAt>new Date(),"Request closed.");
 const owner=await tx.motherProfile.findFirst({where:{userId:user.id,verificationStatus:"APPROVED",kitchen:{verificationStatus:"APPROVED"}}});
 requireThat(owner,"Kitchen approval required.");
 const accepted=a.action==="accept"?[...row.accepted,user.id]:row.accepted;
 const status=a.action==="decline"?"DECLINED":accepted.length===row.owners.length?"ACCEPTED":"REQUESTED";
 await tx.mealBooking.update({where:{id:row.id},data:{accepted,status}});
 if(status!=="REQUESTED")await tx.notification.create({data:{userId:row.customerId,entityId:row.id,kind:"ORDER",emailPending:false,
   title:status==="DECLINED"?"Kitchen declined":"Kitchen accepted",body:"Meal request "+row.id.slice(0,8).toUpperCase()+" · "+
    (status==="DECLINED"?"Review your cart.":(row.summary as unknown as Summary).mode==="delivery"?"Confirm delivery in your cart.":"Review and pay in your cart.")}});
 return {id:row.id,status};
}

export async function listBookings(tx:Tx,user:SessionUser){
 const mother=user.role==="MOTHER";
 requireThat(user.status==="ACTIVE"&&(mother||user.role==="CUSTOMER"),"Account unavailable.");
 const rows=await tx.mealBooking.findMany({where:{...(mother?{owners:{has:user.id}}:{customerId:user.id}),
   status:{in:mother?["REQUESTED","ACCEPTED"]:["REQUESTED","ACCEPTED","DECLINED"]},expiresAt:{gt:new Date()}},orderBy:{createdAt:"desc"},take:50});
 return rows.map(row=>{
  const s=row.summary as unknown as Summary;
  return {id:row.id,createdAt:row.createdAt,status:row.status,...(!mother?{lines:selection.parse(row.selection).lines}:{}),accepted:row.accepted.includes(user.id),expiresAt:row.expiresAt,
   summary:mother?{mode:s.mode,trips:s.trips.filter(t=>t.owner===user.id).map(t=>({slot:t.slot,kitchen:t.kitchen,meals:t.meals,food:t.food}))}:publicSummary(s)};
 });
}
