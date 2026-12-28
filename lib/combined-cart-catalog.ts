import { z } from "zod";
import { type Prisma } from "@/app/generated/prisma/client";
import { groupCartDeliveries, type ResolvedCartLine } from "./combined-cart-pricing";
import { CheckoutError, inputHash } from "./checkout-pricing";
import { linkedOrderParties } from "./workspace-order-eligibility";
import { CUSTOMER_DELIVERY_RADIUS_METERS, mealDeliveryInstant, mealPriceAllowed } from "./marketplace-rules";
import { MAX_BATCH_MEALS } from "./dispatch-rules";
import { customerDeliveryDistance } from "./customer-service-area";
import { configuredKitchenFee } from "./kitchen-delivery-policy";
import { deliveryPhone } from "./order-calling";
import { foodOnlyPrice } from "./menu-price";
import { hasOnlineCourier, NO_COURIER_MESSAGE } from "./delivery-availability";
import { componentsAllowed, slotAllowed } from "./service-windows";
import { weeklyMealSchedule, weeklyPaymentExpired } from "./weekly-meal-schedule";
import { assertProductArea, assertProductSlot, availableProduct, productInclude, productTerms } from "./food-marketplace";

const id=z.string().uuid();
const qty=z.number().int().min(1).max(MAX_BATCH_MEALS);
export const combinedCartSelectionSchema=z.array(z.discriminatedUnion("kind",[
  z.object({kind:z.literal("meal"),menuId:id,addressId:id,quantity:qty}).strict(),
  z.object({kind:z.literal("plan"),menuIds:z.array(id).min(3).max(7),addressId:id,quantity:qty}).strict(),
  z.object({kind:z.literal("product"),requestId:id,version:z.number().int().min(0)}).strict(),
])).min(1).max(50);
type Selection=z.infer<typeof combinedCartSelectionSchema>[number];
const menuInclude={meal:true,cycle:true,kitchen:{include:{mother:{include:{user:true}}}}} satisfies Prisma.MenuInclude;
type Menu=Prisma.MenuGetPayload<{include:typeof menuInclude}>;
type Kitchen=Menu["kitchen"];
type Address=Prisma.AddressGetPayload<{ select: undefined }>;
type Source=
 {kind:"meal"|"plan";menuId:string;stockPool:"stockCount"|"releasedSingleServings";planKey?:string;menuVersion:string;mealUpdatedAt:string;cycleUpdatedAt:string}|
 {kind:"product";productId:string;requestId:string;version:number;terms:string;directCheckout:boolean};
type Resolved={line:ResolvedCartLine;source:Source;kitchenVersion:string;addressVersion:string};

function requireValid(condition:unknown,message:string):asserts condition {
 if(!condition)throw new CheckoutError(message);
}
function paise(value:unknown) {
 const n=Math.round(Number(value)*100);
 requireValid(Number.isSafeInteger(n)&&n>0,"Catalogue price is unavailable.");
 return n;
}

/**
 * Internal phase-two resolver. No orders, receipts, stock reservations or wallet
 * debits are made here. Call again within the eventual SERIALIZABLE confirm
 * transaction, acquire the stock/request/wallet locks, and verify the fingerprint
 * and the quote's discount/funding before creating any orders or payment.
 */
export async function resolveCombinedCartSelections(tx:Prisma.TransactionClient,customerId:string,untrusted:unknown,now=new Date()){
 const parsed=combinedCartSelectionSchema.safeParse(untrusted);
 requireValid(parsed.success,"Choose available meals, plans or reviewed product requests.");
 requireValid(Number.isFinite(now.getTime()),"Invalid checkout time.");
 const customer=await tx.user.findUnique({where:{id:customerId},select:{role:true,status:true}});
 requireValid(customer?.role==="CUSTOMER"&&customer.status==="ACTIVE","Active customer account required.");
 const {mothers}=await linkedOrderParties(customerId,tx);
 const rows:Resolved[]=[];
 const stock=new Map<string,{requested:number;available:number}>();
 const checkedKitchens=new Set<string>();
 const addresses=new Map<string,Address>();
 const menuCache=new Map<string,Menu>();
 const requestIds=new Set<string>();
 const reserve=(key:string,quantity:number,available:number)=>{
  const previous=stock.get(key);
  const requested=(previous?.requested??0)+quantity;
  requireValid(!previous||previous.available===available,"Catalogue changed; review your cart again.");
  requireValid(requested<=available,"Not enough remaining units. Refresh your cart.");
  stock.set(key,{requested,available});
 };
 async function address(addressId:string){
  if(addresses.has(addressId))return addresses.get(addressId)!;
  const a=await tx.address.findFirst({where:{id:addressId,userId:customerId}});
  requireValid(a&&a.latitude!==null&&a.longitude!==null&&deliveryPhone(a.phone),"Choose your own saved delivery address with a valid map pin and phone.");
  addresses.set(addressId,a);return a;
 }
 async function kitchenDelivery(k:Pick<Kitchen,"id"|"motherId"|"verificationStatus"|"isAcceptingOrders"|"latitude"|"longitude"|"city"|"ownFleet"|"deliveryFeePaise"|"deliveryPerKmPaise"|"updatedAt">&{mother:{verificationStatus:string;user:{status:string}}},a:Address){
  requireValid(!mothers.includes(k.motherId),"Choose another kitchen. You cannot order from your own kitchen.");
  requireValid(k.verificationStatus==="APPROVED"&&k.mother.verificationStatus==="APPROVED"&&k.mother.user.status==="ACTIVE"&&k.isAcceptingOrders&&k.latitude!==null&&k.longitude!==null,"This kitchen is not accepting orders.");
  const distance=customerDeliveryDistance(a,k);
  requireValid(distance!==null&&Number.isFinite(distance)&&distance>=0&&distance<=CUSTOMER_DELIVERY_RADIUS_METERS,"Delivery is unavailable to this address.");
  if(!checkedKitchens.has(k.id)){
   requireValid(await hasOnlineCourier(k,tx),NO_COURIER_MESSAGE);
   checkedKitchens.add(k.id);
  }
  return {distanceMeters:distance,configuredDeliveryPaise:configuredKitchenFee(k,distance/1000)};
 }
 async function menu(id:string){
  if(menuCache.has(id))return menuCache.get(id)!;
  const m=await tx.menu.findUnique({where:{id},include:menuInclude});
  requireValid(m,"That meal is no longer available.");
  menuCache.set(id,m);return m;
 }
 async function mealRow(m:Menu,s:Extract<Selection,{kind:"meal"|"plan"}>,planKey?:string){
  requireValid(m.isAvailable&&m.meal.isAvailable&&m.cycle.status==="PUBLISHED","That meal is no longer available.");
  requireValid(m.meal.oneTimeOnly||(componentsAllowed(m.mealPeriod,m.meal.components)&&mealPriceAllowed(m.meal.tier,Number(m.meal.price),m.mealPeriod,m.meal.kitchenNet==null?null:Number(m.meal.kitchenNet))),"This older menu needs a kitchen update.");
  const scheduledFor=mealDeliveryInstant(m.serviceDate,m.deliveryTime);
  requireValid(slotAllowed(m.mealPeriod,m.deliveryTime)&&scheduledFor.getTime()>=now.getTime()+30*60000,"Choose a valid future delivery slot.");
  if(s.kind==="plan"){
   requireValid(!m.meal.oneTimeOnly&&scheduledFor.getTime()<=now.getTime()+7*86400000&&!weeklyPaymentExpired(weeklyMealSchedule(scheduledFor,m.kitchen.weeklyCookingLeadMinutes).paymentDueAt,now),"Choose a regular weekly meal before its payment deadline.");
  }
  const pool=m.meal.oneTimeOnly||s.kind==="plan"?"stockCount":"releasedSingleServings";
  reserve(m.id+":"+pool,s.quantity,m[pool]);
  const a=await address(s.addressId),delivery=await kitchenDelivery(m.kitchen,a);
  rows.push({
   line:{key:s.kind+":"+m.id+":"+a.id,kind:"meal",kitchenId:m.kitchenId,addressId:a.id,scheduledFor,quantity:s.quantity,unitFoodPaise:paise(foodOnlyPrice(m.meal)),includesDelivery:m.meal.kitchenNet!==null,...delivery},
   source:{kind:s.kind,menuId:m.id,stockPool:pool,...(planKey?{planKey}:{}),menuVersion:inputHash([m.cycleId,m.mealId,m.serviceDate.toISOString(),m.deliveryTime,m.mealPeriod,m.stockCount,m.releasedSingleServings,m.isAvailable]),mealUpdatedAt:m.meal.updatedAt.toISOString(),cycleUpdatedAt:m.cycle.updatedAt.toISOString()},
   kitchenVersion:m.kitchen.updatedAt.toISOString(),addressVersion:a.updatedAt.toISOString(),
  });
 }
 for(const selection of parsed.data){
  if(selection.kind==="meal"){
   await mealRow(await menu(selection.menuId),selection);
  }else if(selection.kind==="plan"){
   requireValid(new Set(selection.menuIds).size===selection.menuIds.length,"Choose one meal on each plan day.");
   const menus:Menu[]=[];for(const menuId of selection.menuIds)menus.push(await menu(menuId));
   requireValid(new Set(menus.map(m=>m.kitchenId)).size===1&&new Set(menus.map(m=>m.mealPeriod)).size===1&&new Set(menus.map(m=>m.serviceDate.toISOString().slice(0,10))).size===menus.length,"A plan must use one kitchen, one meal period and distinct dates.");
   const planKey=inputHash([selection.addressId,selection.quantity,[...selection.menuIds].sort()]);
   for(const m of menus)await mealRow(m,selection,planKey);
  }else{
   requireValid(!requestIds.has(selection.requestId),"Duplicate product request.");
   requestIds.add(selection.requestId);
   const r=await tx.productRequest.findFirst({where:{id:selection.requestId,customerId},include:{product:{include:productInclude}}});
   requireValid(r&&r.orderId===null&&r.status==="CUSTOMER_CONFIRM"&&r.version===selection.version&&r.expiresAt>now,"Product request changed or expired. Review the product again.");
   const p=r.product,terms=productTerms(p),snapshot=r.snapshot as Record<string,unknown>|null;
   requireValid(snapshot&&snapshot.terms===terms&&paise(p.meal.price)===paise(r.unitPrice),"Product price or terms changed. Review the product again.");
   requireValid(availableProduct(p,now)&&r.quantity>=p.minimumQuantity&&r.quantity<=100,"This product is unavailable.");
   reserve("product:"+p.id,r.quantity,p.stockCount);
   const a=await address(r.addressId);
   assertProductArea(p,a);assertProductSlot(p,r.scheduledFor,now);
   const delivery=await kitchenDelivery(p.meal.kitchen,a);
   rows.push({
    line:{key:"product:"+r.id,kind:"product",kitchenId:p.meal.kitchenId,addressId:a.id,scheduledFor:r.scheduledFor,quantity:r.quantity,unitFoodPaise:paise(r.unitPrice),...delivery},
    source:{kind:"product",productId:p.id,requestId:r.id,version:r.version,terms,directCheckout:snapshot.directCheckout===true},
    kitchenVersion:p.meal.kitchen.updatedAt.toISOString(),addressVersion:a.updatedAt.toISOString(),
   });
  }
  requireValid(rows.length<=50,"Choose at most 50 actual delivery lines.");
 }
 rows.sort((a,b)=>a.line.key.localeCompare(b.line.key));
 // Reuse canonical grouping so duplicate selections, shared capacity, and
 // inconsistent delivery data fail before any confirmation can be attempted.
 const groups=groupCartDeliveries(rows.map(row=>row.line));
 return {rows,groups,fingerprint:inputHash(rows.map(row=>({...row,line:{...row.line,scheduledFor:row.line.scheduledFor.toISOString()}})))};
}
