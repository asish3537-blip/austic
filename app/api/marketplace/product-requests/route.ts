import {savedAddressOrder} from "@/lib/saved-address-identity";
import {orderCommissionPolicy} from "@/lib/order-commission";
import {configuredKitchenFee,kitchenFeeInput,promotionalKitchenSnapshot} from "@/lib/kitchen-delivery-policy";
import {allocateCredit} from "@/lib/checkout-allocation";
import {sameWorkspaceIdentity} from "@/lib/role-workspace-policy";
import {splitFood} from "@/lib/settlement";
import {includedDelivery} from "@/lib/menu-price";
import {codProvider} from "@/lib/cod";
import { deliveryPhone } from "@/lib/order-calling";
import { checkWalletQuote, CheckoutError, priceCheckout, redeemCoupon } from "@/lib/checkout-pricing";
import { deliveryQuote } from "@/lib/dispatch-rules";
import { loadDispatchPolicy } from "@/lib/dispatch-policy";
import { orderDistance } from "@/lib/partner-income";
import {hasOnlineCourier,NO_COURIER_MESSAGE} from "@/lib/delivery-availability";
import {NextResponse} from "next/server";
import {z} from "zod";
import {randomUUID} from "node:crypto";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {rejectCrossOrigin,serviceUnavailable} from "@/lib/http";
import {productInclude,productTerms,productRequests,availableProduct,assertProductSlot,assertProductArea,MarketError} from "@/lib/food-marketplace";
import {lockWallet,CANCELLATION_CUTOFF_HOURS,CANCELLATION_OPERATION_FEE_INR} from "@/lib/marketplace-rules";
import {nextProductDelivery} from "@/lib/service-windows";
import {DELIVERY_WINDOW_POLICY} from "@/lib/service-windows";
import {checkoutFunds} from "@/lib/pilot-wallet";
import {scheduleEntityPush} from "@/lib/web-push";
import {scheduleCourierOffers} from "@/lib/courier-offers";
import type {Prisma} from "@/app/generated/prisma/client";
const schema=z.discriminatedUnion("action",[
 z.object({action:z.literal("create"),addressId:z.string().uuid().optional(),productId:z.string().uuid(),quantity:z.number().int().min(1).max(100),scheduledFor:z.iso.datetime().optional()}),
 z.object({action:z.enum(["offer","counter"]),requestId:z.string().uuid(),version:z.number().int().min(0),scheduledFor:z.iso.datetime()}),
 z.object({cod:z.boolean().optional(), skipWallet:z.literal(true).optional(), quoteId:z.string().uuid().optional(),couponCode:z.string().max(40).optional(),action:z.enum(["accept","confirm","cancel","decline"]),requestId:z.string().uuid(),version:z.number().int().min(0)})
]);
export async function GET(){const u=await getCurrentUser();if(!u||u.status!=="ACTIVE"||!["CUSTOMER","MOTHER","ADMIN"].includes(u.role))return NextResponse.json({error:"Sign in to view requests."},{status:403});return NextResponse.json({requests:await productRequests(u)},{headers:{"Cache-Control":"private, no-store"}});}
export async function POST(req:Request){const origin=rejectCrossOrigin(req);if(origin)return origin;const u=await getCurrentUser();if(!u||u.status!=="ACTIVE"||!["CUSTOMER","MOTHER"].includes(u.role))return NextResponse.json({error:"Customer or mother access required."},{status:403});const parsed=schema.safeParse(await req.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Choose a request, quantity and valid delivery time."},{status:400});const x=parsed.data;try{
 if(x.action==="create"){
  if(u.role!=="CUSTOMER")throw new MarketError("Only customers can request products.",403);
  const p=await prisma.foodProduct.findUnique({where:{id:x.productId},include:productInclude});if(!p||!availableProduct(p))throw new MarketError("This product is unavailable.");if(sameWorkspaceIdentity(u,p.meal.kitchen.mother.user))throw new MarketError("Choose another kitchen. You cannot order your own products.");if(x.quantity<p.minimumQuantity||x.quantity>p.stockCount)throw new MarketError("Choose a quantity between the minimum and remaining units.");
  const a=await prisma.address.findFirst({where:{userId:u.id,id:x.addressId},orderBy:savedAddressOrder});if(!a)throw new MarketError("Add your delivery address first.");if(!deliveryPhone(a.phone))throw new MarketError("Add a valid delivery phone number before checkout.");assertProductArea(p,a);const at=x.scheduledFor?new Date(x.scheduledFor):nextProductDelivery(p.preparationMode==="READY"?0:p.preparationMinutes,p.preparationMode==="READY"?p.readyUntil:null);if(!at)throw new MarketError("No delivery slot is available before this batch expires. Choose another product.");assertProductSlot(p,at);if(!await hasOnlineCourier(p.meal.kitchen))throw new MarketError(NO_COURIER_MESSAGE);
  const configured=configuredKitchenFee(p.meal.kitchen,orderDistance(p.meal.kitchen,a)!);
  const deliveryFee = configured!=null?configured/100:includedDelivery(Number(p.meal.price)*x.quantity)?0:deliveryQuote(orderDistance(p.meal.kitchen,a)!,await loadDispatchPolicy());
  const r=await prisma.$transaction(async tx=>{await lockWallet(tx,u.id);if(await tx.productRequest.count({where:{customerId:u.id,status:{in:["KITCHEN_REVIEW","CUSTOMER_CONFIRM"]},expiresAt:{gt:new Date()}}})>=20)throw new MarketError("Finish or cancel earlier requests before adding more.");const result=await tx.productRequest.create({data:{customerId:u.id,productId:p.id,addressId:a.id,quantity:x.quantity,status:"CUSTOMER_CONFIRM",scheduledFor:at,expiresAt:new Date(Date.now()+30*60000),unitPrice:p.meal.price,deliveryFee,snapshot:{directCheckout:true,terms:productTerms(p),name:p.meal.name,unit:p.unitLabel,mode:p.preparationMode,ingredients:p.meal.ingredients,allergens:p.meal.allergens,storage:p.storageInstructions,shelfLifeHours:p.shelfLifeHours,readyUntil:p.readyUntil?.toISOString()??null},history:[{role:"CUSTOMER",action:"CHECKOUT_STARTED",at:new Date().toISOString(),deliveryAt:at.toISOString()}]}});return result;});return NextResponse.json({id:r.id,message:"Review your delivery time and total, then place the order. No time agreement is required and no payment has been taken."},{status:201});
 }
 const result=await prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"product-request:"+x.requestId},0))`;
  const r=await tx.productRequest.findUnique({where:{id:x.requestId},include:{product:{include:productInclude},address:true,customer:{select:{status:true}}}});if(!r)throw new MarketError("Request not found.",404);const motherId=r.product.meal.kitchen.mother.userId,customer=u.role==="CUSTOMER"&&r.customerId===u.id,mother=u.role==="MOTHER"&&motherId===u.id;if(!customer&&!mother)throw new MarketError("Request not found.",404);
  if(x.action==="confirm"&&customer&&sameWorkspaceIdentity(u,r.product.meal.kitchen.mother.user))throw new MarketError("Choose another kitchen. You cannot order your own products.");
  if(x.action==="confirm"&&customer&&r.orderId)return {id:r.id,orderId:r.orderId,message:"This request already has an order. No second charge was made."};
  if(r.version!==x.version)throw new MarketError("This request changed. Refresh before responding.");if(!["KITCHEN_REVIEW","CUSTOMER_CONFIRM"].includes(r.status))throw new MarketError("This request is already closed.");if(r.expiresAt<=new Date())throw new MarketError("This offer expired. Start a new request.");if(r.customer.status!=="ACTIVE")throw new MarketError("This customer account is unavailable.");
  const log=Array.isArray(r.history)?r.history:[];if(log.length>=12&&!["cancel","decline","confirm"].includes(x.action))throw new MarketError("The time-change limit is reached. Cancel and start a new request.");
  let status=r.status,time=r.scheduledFor,expires=r.expiresAt;
  if(x.action==="cancel"){if(!customer)throw new MarketError("Only the customer can cancel a request.",403);status="CANCELLED";}
  else if(x.action==="decline"){if(!mother)throw new MarketError("Only the kitchen can decline.",403);status="DECLINED";}
  else{
   if((r.snapshot as Record<string,string>).terms!==productTerms(r.product))throw new MarketError("Product ingredients, price or terms changed. Start a new request to review them.");
   if(!availableProduct(r.product)||r.quantity>r.product.stockCount||r.quantity<r.product.minimumQuantity)throw new MarketError("Product availability changed. Ask the kitchen for a new request.");if(!deliveryPhone(r.address.phone))throw new MarketError("Add a valid delivery phone number before checkout.");assertProductArea(r.product,r.address);
   if(x.action==="offer"||x.action==="accept"){if(!mother||r.status!=="KITCHEN_REVIEW")throw new MarketError("The kitchen can respond when a customer proposal is awaiting review.");if(x.action==="offer")time=new Date(x.scheduledFor);status="CUSTOMER_CONFIRM";expires=new Date(Date.now()+30*60000);}
   else if(x.action==="counter"){if(!customer||r.status!=="CUSTOMER_CONFIRM")throw new MarketError("Wait for the kitchen proposal before changing the time.");time=new Date(x.scheduledFor);status="KITCHEN_REVIEW";expires=new Date(Date.now()+48*3600000);}
   assertProductSlot(r.product,time);
   if(x.action==="confirm"){
    if(!customer||r.status!=="CUSTOMER_CONFIRM")throw new MarketError("This checkout is not ready. Refresh the product and try again.");

    await lockWallet(tx,u.id);
    if(x.skipWallet&&(x.cod||!x.quoteId))throw new CheckoutError("Review your payment choice.");
    const funds = x.cod || x.skipWallet ? {available:0} : await checkoutFunds(tx, u.id);
    const subtotal = Math.round(Number(r.unitPrice)*100)*r.quantity/100;
    const cash=x.cod===true;
      if(cash&&!x.quoteId) throw new CheckoutError("Review the cash total before confirming.");
      const settings=await tx.kitchen.findUniqueOrThrow({where:{id:r.product.meal.kitchenId},select:{id:true,deliveryFeePaise:true,deliveryPerKmPaise:true,ownFleet:true,city:true,latitude:true,longitude:true}});
      const fee=configuredKitchenFee(settings,orderDistance(r.product.meal.kitchen,r.address)!);
      if(!await hasOnlineCourier(settings,tx))throw new MarketError(NO_COURIER_MESSAGE);
      const pricing = await priceCheckout(tx,u.id,{ ...(cash?{cod:true}:{}), ...(x.skipWallet?{skipWallet:true}:{}), target:"product:"+r.id+":"+r.version,food:[subtotal],distanceKm:orderDistance(r.product.meal.kitchen,r.address)!,couponCode:x.couponCode,...kitchenFeeInput(fee),...(settings.ownFleet?{ownFleet:true}:{})},x.quoteId);
    if(pricing.platformFee>0 && !x.quoteId) throw new CheckoutError("Review the total with the platform fee before confirming.");
      checkWalletQuote(pricing,funds.available,x.quoteId);
      const total=pricing.total;
      const {walletApplied:walletUsed,amountDue:due}=allocateCredit(total,funds.available);
    // Product and request locks use a consistent order. Stock is reserved only at final customer checkout.
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"product:"+r.productId},0))`;
    r.product=await tx.foodProduct.findUniqueOrThrow({where:{id:r.productId},include:productInclude});
    if(!availableProduct(r.product)||(r.snapshot as Record<string,string>).terms!==productTerms(r.product))throw new MarketError("Product terms or availability changed. Review a new request before ordering.");assertProductSlot(r.product,time);if(!deliveryPhone(r.address.phone))throw new MarketError("Add a valid delivery phone number before checkout.");assertProductArea(r.product,r.address);
    const stock=await tx.foodProduct.updateMany({where:{id:r.productId,isActive:true,stockCount:{gte:r.quantity},OR:[{preparationMode:"MADE_TO_ORDER"},{readyUntil:{gte:time}}]},data:{stockCount:{decrement:r.quantity}}});if(stock.count!==1)throw new MarketError("The last units were reserved by someone else. No wallet funds were used.");
    const directCheckout=(r.snapshot as Record<string,unknown>).directCheckout===true;
    const order=await tx.order.create({data:{orderNumber:"PP-"+Date.now().toString(36).toUpperCase()+"-"+randomUUID().slice(0,8).toUpperCase(),customerId:u.id,motherId:r.product.meal.kitchen.motherId,kitchenId:r.product.meal.kitchenId,ownFleet:settings.ownFleet,addressId:r.addressId,status:directCheckout?"ORDER_PLACED":"CONFIRMED",paymentStatus:due===0?"CAPTURED":"PENDING",scheduledFor:time,subtotal,deliveryFee:pricing.deliveryFee,discountAmount:pricing.discount,taxAmount:0,totalAmount:total,policySnapshot: { ...orderCommissionPolicy, ...(pricing.coinsUsed?{coinsUsed:Math.round(pricing.discounts[0]*100)}:{}),...(cash&&due>0?{paymentMode:"COD"}:{}),...DELIVERY_WINDOW_POLICY,kind:"PRODUCT",...promotionalKitchenSnapshot(splitFood(subtotal),pricing.distanceKm,Math.max(0,pricing.delivery[0]-(pricing.deliveryDiscount?pricing.discounts[0]:0)),fee,true,pricing.deliveryValueSavings[0]),feeRule:pricing.feeRule,couponCode:pricing.couponCode,productRequestId:r.id,cutoffHours:CANCELLATION_CUTOFF_HOURS,operationFeeINR:CANCELLATION_OPERATION_FEE_INR},items:{create:{mealId:r.product.mealId,mealName:(r.snapshot as Record<string,string>).name,quantity:r.quantity,unitPrice:r.unitPrice,lineTotal:subtotal,dietarySnapshot:{productId:r.productId,unit:r.product.unitLabel,ingredients:r.product.meal.ingredients,allergens:r.product.meal.allergens,requestId:r.id,storage:r.product.storageInstructions,shelfLifeHours:r.product.shelfLifeHours,readyUntil:r.product.readyUntil?.toISOString()??null,category:r.product.meal.category}}},...(due>0?{payments:{create:{provider:cash?codProvider:"not_configured",status:"PENDING",amount:due,currency:"INR"}}}:{}),events:{create:directCheckout?[{actorUserId:u.id,status:"ORDER_PLACED",detail:"Customer completed direct product checkout. Delivery slot follows the published preparation time."}]:[{actorUserId:u.id,status:"ORDER_PLACED",detail:"Product ordered after both sides agreed the delivery time."},{actorUserId:motherId,status:"CONFIRMED",detail:"Kitchen time agreement recorded; customer completed checkout."}]}}});
    await redeemCoupon(tx,u.id,pricing,[order.id]);
    if(walletUsed>0)await tx.walletLedgerEntry.create({data:{userId:u.id,orderId:order.id,direction:"DEBIT",amount:walletUsed,reference:"product-request:"+r.id,description:"Wallet applied to "+order.orderNumber}});
    await tx.productRequest.update({where:{id:r.id},data:{status:"CONFIRMED",version:{increment:1},orderId:order.id,history:[...log,{role:u.role,action:"CHECKOUT",at:new Date().toISOString(),deliveryAt:time.toISOString()}] as Prisma.InputJsonValue}});
    await tx.notification.createMany({data:[{userId:u.id,title:"Product order confirmed",body:order.orderNumber+" is in Your orders & tracking. Remaining due ₹"+due.toFixed(2)+"; no online charge was made.",kind:"ORDER",entityId:order.id},{userId:motherId,title:"Product checkout completed",body:order.orderNumber+(cash?" · Pay on delivery (UPI). Review the incoming order.":" · review the incoming order. Start preparation only after payment confirmation."),kind:"ORDER",entityId:order.id}]});return {id:r.id,orderId:order.id,amountDue:due,message:cash&&due>0?"Order placed. Pay by UPI at delivery.":directCheckout?"Product order placed. Complete any remaining payment and follow its updates in Purchases & tracking.":"Order saved for the agreed time. Any amount not covered by wallet remains due; no online charge was made."};
   }
  }
  await tx.productRequest.update({where:{id:r.id},data:{status,scheduledFor:time,expiresAt:expires,version:{increment:1},history:[...log,{role:u.role,action:x.action.toUpperCase(),at:new Date().toISOString(),deliveryAt:time.toISOString()}] as Prisma.InputJsonValue}});
  await tx.notification.create({data:{userId:customer?motherId:r.customerId,title:"Product delivery request updated",body:status==="CUSTOMER_CONFIRM"?"Kitchen agreed a time. Review and confirm checkout within 30 minutes. Stock is not held yet.":"A product request needs your review in Marketplace.",kind:"ORDER",entityId:r.id}});return {id:r.id,message:status==="CUSTOMER_CONFIRM"?"Time proposed. The customer must confirm and check out within 30 minutes.":"Request updated. No payment was taken."};
 },{timeout:15000});scheduleEntityPush([result.orderId??result.id]);if(result.orderId)scheduleCourierOffers([result.orderId]);return NextResponse.json(result);
 }catch(e){if(e instanceof Error&&e.message==="Insufficient kitchen share for delivery")return NextResponse.json({error:"This order does not cover the kitchen delivery share."},{status:409});if(e instanceof CheckoutError)return NextResponse.json({error:e.message},{status:409});if(e instanceof MarketError)return NextResponse.json({error:e.message},{status:e.status});console.error("Product request failed",e instanceof Error?e.name:"");return serviceUnavailable();}}
