import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {cartGroups,cartSubtotal,cartGroupDeliveryEstimate,parseCart,type CartLine} from "../lib/customer-cart";
import {splitFood} from "../lib/settlement";
import {restoreUnpreparedCapacity} from "../lib/restore-capacity";
import {reservationExpired} from "../lib/meal-dispatch-day";
import type {Prisma} from "../app/generated/prisma/client";
import type {SessionUser} from "../lib/auth";

test("cart groups verified kitchen IDs and exact slots, not display names",()=>{
 const kitchenId=randomUUID(),base={kitchen:"Kitchen",name:"Meal",price:100,quantity:1,min:1,max:5};
 const meal=(overrides:Partial<CartLine>={})=>({...base,kind:"meal",id:randomUUID(),tier:"BASE",kitchenId,serviceDate:"2027-01-01",deliveryTime:"12:30",...overrides}) as CartLine;
 const a=meal(),b=meal(),c=meal(),different=meal({kitchenId:randomUUID()}),later=meal({deliveryTime:"12:45"});
 assert.equal(cartGroups([a,b,c,different,later]).length,3);
 assert.equal(cartSubtotal([a,b,c]),300);
 assert.equal(cartSubtotal([a]),100);
 for(const deliveryEstimate of [9,19,29,92]){
  const first=meal({deliveryEstimate}),second=meal({deliveryEstimate});
  assert.equal(cartGroupDeliveryEstimate([first]),deliveryEstimate);
  assert.equal(cartGroupDeliveryEstimate([first,second]),19);
 }
 assert.equal(cartGroupDeliveryEstimate([a,b]),null);
 const product=(overrides:Partial<CartLine>={})=>({...base,kind:"product",id:randomUUID(),kitchenId,unit:"pack",...overrides}) as CartLine;
 assert.equal(cartGroups([product(),product(),product({addressId:randomUUID()}),product({kitchenId:undefined})]).length,3);
 assert.equal(parseCart([product()]).length,1);
 assert.equal(splitFood(300).platformFeePaise,900);
 assert.equal(splitFood(100).platformFeePaise,700);
});

const user={id:randomUUID(),name:"Fixture",email:"fixture@example.invalid",status:"ACTIVE",role:"CUSTOMER",emailVerifiedAt:new Date()} satisfies SessionUser;
const kitchen={id:randomUUID(),motherId:randomUUID(),mother:{userId:randomUUID(),verificationStatus:"APPROVED",user:{id:randomUUID(),status:"ACTIVE"}},city:"Bhubaneswar",latitude:20.25,longitude:85.83,verificationStatus:"APPROVED",isAcceptingOrders:true,ownFleet:false,deliveryFeePaise:2900,deliveryPerKmPaise:null};
const address={id:randomUUID(),phone:"9876543210",latitude:20.25,longitude:85.83,city:"Bhubaneswar",label:"Home",recipientName:"Fixture",addressLine1:"Fixture address",locality:"Test",pinCode:"751018"};
const serviceDate=new Date(new Date(Date.now()+86400000).toISOString().slice(0,10)+"T00:00:00.000Z");
const meal=(id:string)=>({id,mealId:randomUUID(),kitchenId:kitchen.id,kitchen,serviceDate,deliveryTime:"12:30",mealPeriod:"LUNCH",isAvailable:true,stockCount:5,releasedSingleServings:5,meal:{name:"Fixture meal",oneTimeOnly:true,isAvailable:true,price:100,kitchenNet:null,category:"VEGETARIAN",tier:"BASE",components:[],allergens:[]},cycle:{status:"PUBLISHED"}});
const product=(id:string)=>({id,mealId:randomUUID(),meal:{name:"Fixture product",price:100,kitchenId:kitchen.id,kitchen,isAvailable:true,category:"VEGETARIAN",ingredients:[],allergens:[]},isActive:true,stockCount:10,minimumQuantity:1,preparationMode:"MADE_TO_ORDER",preparationMinutes:15,readyUntil:null,unitLabel:"pack",storageInstructions:"Keep cool",shelfLifeHours:24});
type OrderWrite={orderNumber:string;items:{create:unknown[]};payments:{create:{amount:number}};paymentStatus:string;deliveryFee:number;policySnapshot:{platformFeePaise:number}};
type QuoteWrite={id:string;customerId:string;inputHash:string;payload:unknown;expiresAt:Date};
type ReceiptWrite={id:string;requestHash:string;response:unknown};
type Writes={orders:OrderWrite[];requests:unknown[];reservations:string[];notifications:unknown[];wallet:{amount:number}[]};
type IdWhere={where:{id:string}};
function fixture(kind:"meal"|"product",walletAmount=0){
 const ids=[randomUUID(),randomUUID(),randomUUID()].sort(),menus=ids.map(meal),products=ids.map(product);
 const writes:Writes={orders:[],requests:[],reservations:[],notifications:[],wallet:[]};
 const quotes=new Map<string,QuoteWrite>(),receipts=new Map<string,ReceiptWrite>();
 const tx={
  $queryRaw:async()=>[],
  address:{findFirst:async()=>address},
  menu:{findMany:async()=>menus,updateMany:async({where}:IdWhere)=>{writes.reservations.push(where.id);return {count:1}}},
  foodProduct:{findMany:async()=>products,updateMany:async({where}:IdWhere)=>{writes.reservations.push(where.id);return {count:1}}},
  deliveryAgentProfile:{findMany:async()=>[{isAvailable:true,serviceLatitude:kitchen.latitude,serviceLongitude:kitchen.longitude,serviceRadiusMeters:10000,fleetKitchenId:null}]},
  checkoutQuote:{create:async({data}:{data:Omit<QuoteWrite,"id">})=>{const q={...data,id:randomUUID()};quotes.set(q.id,q);return q},findUnique:async({where}:IdWhere)=>quotes.get(where.id)},
  checkoutReceipt:{create:async({data}:{data:ReceiptWrite})=>{receipts.set(data.id,data);return data},findUnique:async({where}:IdWhere)=>receipts.get(where.id)},
  order:{count:async()=>1,findMany:async()=>[],create:async({data}:{data:OrderWrite})=>{writes.orders.push(data);return {id:randomUUID(),orderNumber:data.orderNumber,paymentStatus:data.paymentStatus}}},
  productRequest:{create:async({data}:{data:unknown})=>{writes.requests.push(data);return data}},
  notification:{create:async({data}:{data:unknown})=>{writes.notifications.push(data);return data}},
  walletLedgerEntry:{findFirst:async()=>null,aggregate:async({where}:{where:{direction:string}})=>({_sum:{amount:where.direction==="CREDIT"?walletAmount:0}}),create:async({data}:{data:{amount:number}})=>{writes.wallet.push(data);return data}},
  payment:{findFirst:async()=>null},
  coupon:{findMany:async()=>[]},
  asapShipment:{findMany:async()=>[]},
 } as unknown as Prisma.TransactionClient;
 return {tx,writes,quotes,menus,products,input:{kind,lines:ids.map(id=>({id,quantity:1})),addressId:address.id,skipWallet:true as const,cod:false as const,couponCode:""}};
}
// Inject a no-connection Prisma placeholder before importing application modules.
Object.assign(globalThis,{paustikPrisma:{}});
const {groupCheckout,groupCheckoutSchema}=await import("../lib/grouped-checkout");

for(const kind of ["meal","product"] as const)test(kind+" group: one capped meal or existing Pantry delivery payment",async()=>{
 const f=fixture(kind);
 const quote=await groupCheckout(f.tx,user,f.input);
 assert.ok("quoteId" in quote);
 if(!("quoteId" in quote))throw Error("No quote");
 const expectedDelivery=kind==="meal"?19:39,total=309+expectedDelivery;
 assert.equal(quote.subtotal,300);assert.equal(quote.platformFee,9);assert.equal(quote.deliveryFee,expectedDelivery);assert.equal(quote.total,total);assert.equal(quote.amountDue,total);
 assert.equal(f.writes.orders.length,0);assert.equal(f.writes.reservations.length,0);
 const confirm={...f.input,quoteId:quote.quoteId,scheduledFor:quote.scheduledFor};
 const result=await groupCheckout(f.tx,user,confirm);
 assert.ok("orderId" in result);
 assert.equal(f.writes.orders.length,1);assert.equal(f.writes.reservations.length,3);
 const order=f.writes.orders[0];
 assert.equal(order.items.create.length,3);assert.equal(order.payments.create.amount,total);assert.equal(order.paymentStatus,"PENDING");
 assert.equal(order.deliveryFee,expectedDelivery);assert.equal(order.policySnapshot.platformFeePaise,900);
 assert.equal(f.writes.requests.length,kind==="product"?1:0);
 assert.equal(f.writes.notifications.length,1,"unpaid checkout must not notify kitchen");
 assert.deepEqual(await groupCheckout(f.tx,user,confirm),result);
 assert.equal(f.writes.orders.length,1,"retry must not create another order");
 await assert.rejects(groupCheckout(f.tx,user,{...confirm,lines:confirm.lines.map((l,i)=>i===0?{...l,quantity:2}:l)}),/already used/);
});
test("reject mixed kitchen, mismatched slot, duplicate items and changed quantity before order creation",async()=>{
 const f=fixture("meal");
 const valid=await groupCheckout(f.tx,user,f.input);if(!("quoteId" in valid))throw Error("No quote");
 await assert.rejects(groupCheckout(f.tx,user,{...f.input,quoteId:valid.quoteId,scheduledFor:valid.scheduledFor,lines:f.input.lines.map((l,i)=>i===0?{...l,quantity:2}:l)}),/quote changed/);
 f.menus[1].deliveryTime="13:30";
 await assert.rejects(groupCheckout(f.tx,user,f.input),/same valid delivery/);
 f.menus[1].deliveryTime="12:30"; f.menus[1].kitchenId=randomUUID();
 await assert.rejects(groupCheckout(f.tx,user,f.input),/same kitchen/);
 assert.equal(f.writes.orders.length,0);
 assert.equal(groupCheckoutSchema.safeParse({...f.input,lines:[f.input.lines[0],f.input.lines[0]]}).success,false);
});
test("wallet applies once across all lines, and expiry includes unpaid grouped product orders",async()=>{
 const f=fixture("meal",100);
 const input={...f.input,skipWallet:undefined};
 const q=await groupCheckout(f.tx,user,input);if(!("quoteId" in q))throw Error("No quote");
 assert.equal(q.walletApplied,100);assert.equal(q.amountDue,228);
 await groupCheckout(f.tx,user,{...input,quoteId:q.quoteId,scheduledFor:q.scheduledFor});
 assert.equal(f.writes.wallet.length,1);assert.equal(f.writes.wallet[0].amount,100);assert.equal(f.writes.orders[0].payments.create.amount,228);
 const now=new Date();
 assert.equal(reservationExpired({orderNumber:"PP-group",subscriptionId:null,orderedAt:now,weeklyPaymentDueAt:null,policySnapshot:{groupedCheckout:true,reservationMinutes:120,groupPaymentDeadline:new Date(now.getTime()-1).toISOString()}},now),true);
});

test("grouped cancellation restores every meal or product line exactly once",async()=>{
 const restored:string[]=[];
 const tx={menu:{updateMany:async({where}:IdWhere)=>{restored.push(where.id)}},foodProduct:{updateMany:async({where}:IdWhere)=>{restored.push(where.id)}},$queryRaw:async()=>[]} as unknown as Prisma.TransactionClient;
 await restoreUnpreparedCapacity(tx,[{quantity:2,dietarySnapshot:{menuId:"a"}},{quantity:1,dietarySnapshot:{menuId:"b",releasedWeeklyServing:true}},{quantity:3,dietarySnapshot:{productId:"c"}}]);
 assert.deepEqual(restored,["a","b","c"]);
});

test("weekly platform fee is capped once per checkout and grouping surcharge never multiplies by servings",async()=>{
 const {priceCheckout}=await import("../lib/checkout-pricing");
 const f=fixture("meal");
 const q=await priceCheckout(f.tx,user.id,{target:"menus:weekly",food:[300,300,300],distanceKm:1,kitchenDeliveryFeePaise:2900});
 assert.deepEqual(q.platformFees,[3,3,3]);assert.equal(q.deliveryFee,13.5);
 const group=await priceCheckout(f.tx,user.id,{target:"menus:group",food:[500],distanceKm:1,groupedDelivery:true,kitchenDeliveryFeePaise:2900});
 assert.equal(group.deliveryFee,17.2);assert.equal(group.platformFee,9);
});
