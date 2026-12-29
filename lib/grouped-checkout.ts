import {savedAddressOrder} from "@/lib/saved-address-identity";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import type { SessionUser } from "@/lib/auth";
import { checkoutFunds } from "@/lib/pilot-wallet";
import { lockWallet, mealDeliveryInstant, mealPriceAllowed, CUSTOMER_DELIVERY_RADIUS_METERS, CANCELLATION_CUTOFF_HOURS, CANCELLATION_OPERATION_FEE_INR } from "@/lib/marketplace-rules";
import { MAX_BATCH_MEALS } from "@/lib/dispatch-rules";
import { customerDeliveryDistance } from "@/lib/customer-service-area";
import { deliveryPhone } from "@/lib/order-calling";
import { sameWorkspaceIdentity } from "@/lib/role-workspace-policy";
import { configuredKitchenFee, kitchenFeeInput, promotionalKitchenSnapshot } from "@/lib/kitchen-delivery-policy";
import { CheckoutError, priceCheckout, inputHash, previousCheckout, saveCheckout, checkWalletQuote, redeemCoupon } from "@/lib/checkout-pricing";
import { allocateCredit } from "@/lib/checkout-allocation";
import { foodOnlyPrice } from "@/lib/menu-price";
import { splitFood } from "@/lib/settlement";
import { componentsAllowed, slotAllowed, nextProductDelivery, DELIVERY_WINDOW_POLICY } from "@/lib/service-windows";
import { availableProduct, assertProductArea, assertProductSlot, productInclude, productTerms } from "@/lib/food-marketplace";
import { hasOnlineCourier, NO_COURIER_MESSAGE } from "@/lib/delivery-availability";
import { separateCharges } from "@/lib/bill-lines";
import { availableCheckoutOffers } from "@/lib/checkout-offers";
import { coinAccount } from "@/lib/coin-account";
import { approximateDistanceKm } from "@/lib/location-privacy";
import { orderCommissionPolicy } from "@/lib/order-commission";
import { sameDay } from "@/lib/meal-dispatch-day";
import { receiptNotice } from "@/lib/meal-email-policy";
import type { Prisma } from "@/app/generated/prisma/client";

export const groupCheckoutSchema = z.object({
  kind: z.enum(["meal", "product"]),
  lines: z.array(z.object({ id:z.string().uuid(), quantity:z.number().int().min(1).max(100) })).min(2).max(20),
  addressId:z.string().uuid().optional(),
  scheduledFor:z.iso.datetime().optional(),
  skipWallet:z.literal(true).optional(),
  couponCode:z.string().max(40).optional(),
  cod:z.literal(false).optional(),
  quoteId:z.string().uuid().optional(),
}).refine(x=>new Set(x.lines.map(line=>line.id)).size===x.lines.length,"Choose each item once.");

export type GroupCheckoutSelection=z.infer<typeof groupCheckoutSchema>;
/** Caller uses a database transaction; one quote produces exactly one order. */
export async function groupCheckout(tx:Prisma.TransactionClient,user:SessionUser,x:GroupCheckoutSelection){
 const lines=[...x.lines].sort((a,b)=>a.id.localeCompare(b.id));
 const quantities=new Map(lines.map(line=>[line.id,line.quantity]));
 const product=x.kind==="product";
   await lockWallet(tx,user.id);
   const previous=await previousCheckout<{orderId:string;amountDue:number;total:number}>(tx,user.id,x.quoteId,x);
   if(previous)return previous;
   // Serialize stock edits in deterministic ID order. Quote never reserves stock.
   if(x.quoteId&&product)for(const line of lines)await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"product:"+line.id},0))`;
   const address=await tx.address.findFirst({where:{userId:user.id,id:x.addressId},orderBy:savedAddressOrder});
   if(!address||!deliveryPhone(address.phone)||address.latitude==null||address.longitude==null)throw new CheckoutError("Save a valid delivery address, phone and delivery pin.");
   const menus=product?[]:await tx.menu.findMany({where:{id:{in:lines.map(l=>l.id)}},include:{meal:true,cycle:true,kitchen:{include:{mother:{include:{user:true}}}}},orderBy:{id:"asc"}});
   const products=product?await tx.foodProduct.findMany({where:{id:{in:lines.map(l=>l.id)}},include:productInclude,orderBy:{id:"asc"}}):[];
   if(menus.length+products.length!==lines.length)throw new CheckoutError("An item is no longer available; update your cart.");
   const kitchen=product?products[0].meal.kitchen:menus[0].kitchen;
   if(kitchen.verificationStatus!=="APPROVED"||!kitchen.isAcceptingOrders||kitchen.mother.user.status!=="ACTIVE"||sameWorkspaceIdentity(user,kitchen.mother.user))throw new CheckoutError("Choose an available kitchen other than your own.");
   if(menus.some(m=>m.kitchenId!==kitchen.id)||products.some(p=>p.meal.kitchenId!==kitchen.id))throw new CheckoutError("Group only items from the same kitchen.");
   const distance=customerDeliveryDistance(address,kitchen);
   if(distance==null||!Number.isFinite(distance)||distance>CUSTOMER_DELIVERY_RADIUS_METERS)throw new CheckoutError("Delivery is unavailable to this address for this kitchen.");
   const distanceKm=distance/1000;
   const fee=configuredKitchenFee(kitchen,distanceKm);
   let scheduled:Date;
   if(product){
    for(const p of products){
     const q=quantities.get(p.id)!;
     if(!availableProduct(p)||q<p.minimumQuantity||q>p.stockCount)throw new CheckoutError("A product's quantity or availability changed. Update your cart.");
     assertProductArea(p,address);
    }
    const readyDeadlines=products.filter(p=>p.preparationMode==="READY").map(p=>p.readyUntil!.getTime());
    const latestReady=readyDeadlines.length?new Date(Math.min(...readyDeadlines)):null;
    const common=x.scheduledFor?new Date(x.scheduledFor):nextProductDelivery(Math.max(...products.map(p=>p.preparationMode==="READY"?0:p.preparationMinutes)),latestReady);
    if(!common)throw new CheckoutError("These products have no common delivery time. Select a different group.");
    scheduled=common;
    for(const p of products)assertProductSlot(p,scheduled);
   }else{
    if(lines.reduce((n,l)=>n+l.quantity,0)>MAX_BATCH_MEALS)throw new CheckoutError("A grouped local meal delivery can contain up to "+MAX_BATCH_MEALS+" servings. Contact the kitchen for a bulk arrangement.");
    scheduled=mealDeliveryInstant(menus[0].serviceDate,menus[0].deliveryTime);
    for(const m of menus){
     const q=quantities.get(m.id)!;
     if(!m.isAvailable||!m.meal.isAvailable||m.cycle.status!=="PUBLISHED"||(m.meal.oneTimeOnly?m.stockCount:m.releasedSingleServings)<q)throw new CheckoutError("A meal has sold out or its quantity changed. Update your cart.");
     if(!m.meal.oneTimeOnly&&(!componentsAllowed(m.mealPeriod,m.meal.components)||!mealPriceAllowed(m.meal.tier,Number(m.meal.price),m.mealPeriod,m.meal.kitchenNet==null?null:Number(m.meal.kitchenNet))))throw new CheckoutError("A selected menu needs a kitchen update.");
     if(mealDeliveryInstant(m.serviceDate,m.deliveryTime).getTime()!==scheduled.getTime()||!slotAllowed(m.mealPeriod,m.deliveryTime)||scheduled.getTime()<Date.now()+30*60000)throw new CheckoutError("Group only meals with the same valid delivery date and time.");
    }
   }
   if(x.quoteId&&!x.scheduledFor)throw new CheckoutError("Review the delivery date and time again.");
   if(x.scheduledFor&&new Date(x.scheduledFor).getTime()!==scheduled.getTime())throw new CheckoutError("The delivery slot changed. Review your cart.");
   if(!await hasOnlineCourier(kitchen,tx))throw new CheckoutError(NO_COURIER_MESSAGE);
   const items=product?products.map(p=>{
     const quantity=quantities.get(p.id)!,unitPrice=Number(p.meal.price);
     return {mealId:p.mealId,mealName:p.meal.name,quantity,unitPrice,lineTotal:Math.round(unitPrice*100)*quantity/100,dietarySnapshot:{productId:p.id,unit:p.unitLabel,ingredients:p.meal.ingredients,allergens:p.meal.allergens,storage:p.storageInstructions,shelfLifeHours:p.shelfLifeHours,readyUntil:p.readyUntil?.toISOString()??null,category:p.meal.category}};
   }):menus.map(m=>{
     const quantity=quantities.get(m.id)!,unitPrice=foodOnlyPrice(m.meal);
     return {mealId:m.mealId,mealName:m.meal.name,quantity,unitPrice,lineTotal:Math.round(unitPrice*100)*quantity/100,dietarySnapshot:{category:m.meal.category,tier:m.meal.tier,components:m.meal.components,allergens:m.meal.allergens,menuId:m.id,releasedWeeklyServing:!m.meal.oneTimeOnly,mealPeriod:m.mealPeriod}};
   });
   const subtotal=items.reduce((sum,item)=>sum+Math.round(item.lineTotal*100),0)/100;
   const itemTerms=product?products.map(p=>[p.id,productTerms(p)]):menus.map(m=>[m.id,foodOnlyPrice(m.meal),m.meal.kitchenNet?.toString(),m.mealId,m.meal.name,m.mealPeriod,m.meal.oneTimeOnly,m.meal.components,m.meal.allergens]);
   // Bind exact quantities, prices, terms, address and slot to a short-lived quote.
   const target=(product?"products:":"menus:")+"group:"+inputHash({lines,itemTerms,addressId:address.id,scheduled:scheduled.toISOString()});
   const input={...(x.skipWallet?{skipWallet:true as const}:{}),groupedDelivery:true,...(!product?{included:[menus.every(m=>m.meal.kitchenNet!=null)]}:{}),target,food:[subtotal],distanceKm,couponCode:x.couponCode,...kitchenFeeInput(fee),...(kitchen.ownFleet?{ownFleet:true}:{})};
   const pricing=await priceCheckout(tx,user.id,input,x.quoteId);
   const legacyFood=menus.reduce((sum,m,index)=>sum+(m.meal.kitchenNet==null?Math.round(items[index].lineTotal*100):0),0)/100;
   const legacy=legacyFood>0?splitFood(legacyFood):{kitchenNetPaise:0,kitchenCommissionPaise:0};
   const combinedBase=product?splitFood(subtotal):menus.reduce((acc,m,index)=>{
    if(m.meal.kitchenNet==null)return acc;
    const net=Math.round(Number(m.meal.kitchenNet)*100)*quantities.get(m.id)!;
    return {kitchenNetPaise:acc.kitchenNetPaise+net,kitchenCommissionPaise:acc.kitchenCommissionPaise+Math.max(0,Math.round(items[index].lineTotal*100)-net)};
   },{kitchenNetPaise:legacy.kitchenNetPaise,kitchenCommissionPaise:legacy.kitchenCommissionPaise});
   // Preserve each published kitchen net; calculate the legacy commission once on the legacy subtotal.
   const settlement=promotionalKitchenSnapshot(combinedBase,distanceKm,Math.max(0,pricing.deliveryFee-(pricing.deliveryDiscount?pricing.discount:0)),fee,product,pricing.deliveryValueSavings[0]);
   const funds=x.skipWallet?{available:0,review:false}:await checkoutFunds(tx,user.id);
   const {walletApplied,amountDue}=allocateCredit(pricing.total,funds.available);
   if(!x.quoteId){
    const quote=await tx.checkoutQuote.create({data:{customerId:user.id,inputHash:inputHash({...input,couponCode:(x.couponCode||"").trim().toUpperCase()}),payload:{...pricing,walletApplied},expiresAt:new Date(Date.now()+15*60000)}});
    return {...pricing,quoteId:quote.id,expiresAt:quote.expiresAt,scheduledFor:scheduled.toISOString(),addressId:address.id,deliveryAddress:`${address.label} · ${address.recipientName} · ${address.addressLine1}, ${address.locality}, ${address.city} ${address.pinCode}`,cod:false,skipWallet:x.skipWallet,walletApplied,amountDue,eligibleCredit:funds.available,walletReview:funds.review,availableCoins:pricing.coinsUsed??(await coinAccount(tx,user.id)).total,charges:separateCharges(pricing),offers:await availableCheckoutOffers(tx,user.id,subtotal,pricing.deliveryFee),distanceKm:approximateDistanceKm(distanceKm)};
   }
   checkWalletQuote(pricing,funds.available,x.quoteId);
   for(const m of menus){
    const quantity=quantities.get(m.id)!;
    const r=await tx.menu.updateMany({where:{id:m.id,kitchenId:m.kitchenId,serviceDate:m.serviceDate,deliveryTime:m.deliveryTime,isAvailable:true,cycle:{status:"PUBLISHED"},meal:{oneTimeOnly:m.meal.oneTimeOnly,isAvailable:true,price:m.meal.price,kitchenNet:m.meal.kitchenNet},...(m.meal.oneTimeOnly?{stockCount:{gte:quantity}}:{releasedSingleServings:{gte:quantity}})},data:m.meal.oneTimeOnly?{stockCount:{decrement:quantity}}:{releasedSingleServings:{decrement:quantity}}});
    if(r.count!==1)throw new CheckoutError("A meal sold out. No payment was taken.");
   }
   for(const p of products){
    const quantity=quantities.get(p.id)!;
    const r=await tx.foodProduct.updateMany({where:{id:p.id,isActive:true,stockCount:{gte:quantity},OR:[{preparationMode:"MADE_TO_ORDER"},{readyUntil:{gte:scheduled}}]},data:{stockCount:{decrement:quantity}}});
    if(r.count!==1)throw new CheckoutError("A product sold out. No payment was taken.");
   }
   const paymentDeadline=new Date(Math.min(Date.now()+2*3600000,scheduled.getTime()-(30+(product?Math.max(...products.map(p=>p.preparationMode==="READY"?0:p.preparationMinutes)):0))*60000));
   if(amountDue>0&&paymentDeadline<=new Date())throw new CheckoutError("The delivery slot is too close to reserve for online payment. Review a fresh quote.");
   const orderNumber=(product?"PP-":"PS-")+Date.now().toString(36).toUpperCase()+"-"+randomUUID().slice(0,8).toUpperCase();
   const order=await tx.order.create({data:{
    orderNumber,customerId:user.id,motherId:kitchen.motherId,kitchenId:kitchen.id,addressId:address.id,ownFleet:kitchen.ownFleet,status:"ORDER_PLACED",paymentStatus:amountDue===0?"CAPTURED":"PENDING",scheduledFor:scheduled,subtotal,deliveryFee:pricing.deliveryFee,discountAmount:pricing.discount,taxAmount:0,totalAmount:pricing.total,currency:"INR",
    policySnapshot:{...orderCommissionPolicy,...DELIVERY_WINDOW_POLICY,...settlement,groupedCheckout:true,groupPaymentDeadline:paymentDeadline.toISOString(),groupedDeliveryPaise:pricing.feeRule.groupedDeliveryPaise??0,platformFeePaise:Math.round(pricing.platformFee*100),feeRule:pricing.feeRule,couponCode:pricing.couponCode,reservationMinutes:120,maxLocalMealUnits:MAX_BATCH_MEALS,...(product?{kind:"PRODUCT"}:{mealPeriod:menus[0].mealPeriod}),...(pricing.coinsUsed?{coinsUsed:Math.round(pricing.discount*100)}:{}),cutoffHours:CANCELLATION_CUTOFF_HOURS,operationFeeINR:CANCELLATION_OPERATION_FEE_INR},
    items:{create:items as Prisma.OrderItemUncheckedCreateWithoutOrderInput[]},...(amountDue>0?{payments:{create:{provider:"not_configured",status:"PENDING",amount:amountDue,currency:"INR"}}}:{}),events:{create:{actorUserId:user.id,status:"ORDER_PLACED",detail:amountDue===0?"Grouped order paid with wallet credit.":"Grouped order reserved. Preparation starts only after payment confirmation."}}
   }});
   // The existing optional request is the product-order classification marker. All
   // checked-out products are recorded individually on the order and restored by line on cancellation.
   if(product){
    const anchor=products[0],quantity=quantities.get(anchor.id)!;
    await tx.productRequest.create({data:{customerId:user.id,productId:anchor.id,addressId:address.id,orderId:order.id,quantity,status:"CONFIRMED",scheduledFor:scheduled,expiresAt:new Date(Date.now()+30*60000),unitPrice:anchor.meal.price,deliveryFee:pricing.deliveryFee,snapshot:{directCheckout:true,groupedCheckout:true,terms:productTerms(anchor),name:anchor.meal.name,unit:anchor.unitLabel,items:items.map(i=>({name:i.mealName,quantity:i.quantity,unitPrice:i.unitPrice,lineTotal:i.lineTotal}))},history:[{role:"CUSTOMER",action:"CHECKOUT",at:new Date().toISOString(),deliveryAt:scheduled.toISOString()}]}});
   }
   if(walletApplied>0)await tx.walletLedgerEntry.create({data:{userId:user.id,orderId:order.id,direction:"DEBIT",amount:walletApplied,reference:"order:"+order.id,description:"Wallet applied to "+orderNumber}});
   await redeemCoupon(tx,user.id,pricing,[order.id]);
   if(amountDue===0&&sameDay(scheduled))await tx.notification.create({data:{userId:kitchen.mother.userId,emailPending:false,title:"New paid grouped order",body:orderNumber+" · "+items.map(i=>i.quantity+" × "+i.mealName).join(", "),kind:"ORDER",entityId:order.id}});
   if(amountDue===0&&walletApplied>0)await tx.notification.create({data:receiptNotice(user.id,order.id,"MEAL_WALLET")});
   await tx.notification.create({data:{userId:user.id,emailPending:false,title:amountDue===0?"Grouped order paid":"Grouped order reserved · payment pending",body:orderNumber+(amountDue===0?" · Paid. Awaiting kitchen confirmation.":" · Pay once to confirm all items. Preparation has not started."),kind:"ORDER",entityId:order.id}});
   const response={created:true,orderId:order.id,orderNumber,total:pricing.total,walletApplied,amountDue,paymentStatus:order.paymentStatus};
   await saveCheckout(tx,user.id,x.quoteId,x,response);
   return response;
}
