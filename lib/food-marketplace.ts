import {savedAddressOrder} from "@/lib/saved-address-identity";
import {productPhotoFingerprint} from "@/lib/food-photo-verification";
import {hasProductPhoto} from "@/lib/product-photo";
import {fleetPickupAllowed} from "./kitchen-delivery-policy";
import {onlineCouriers} from "@/lib/delivery-availability";
import {courierCovers} from "@/lib/courier-offers";
import {createHash} from "node:crypto";
import {prisma} from "@/lib/prisma";
import {linkedOrderParties} from "@/lib/workspace-order-eligibility";
import {CUSTOMER_DELIVERY_RADIUS_METERS} from "@/lib/marketplace-rules";
import {customerDeliveryBounds,withinCustomerDeliveryArea} from "@/lib/customer-service-area";
import {customerDiscoveryLocation,catalogueDeliveryEligibility} from "@/lib/customer-discovery-location";
import {validProductSlot} from "@/lib/service-windows";
import type {Prisma} from "@/app/generated/prisma/client";
export const PRODUCT_DELIVERY_RADIUS_METERS=CUSTOMER_DELIVERY_RADIUS_METERS;
export class MarketError extends Error{constructor(message:string,public status=409){super(message);}}
export const productInclude={meal:{include:{kitchen:{include:{mother:{include:{user:{select:{id:true,status:true,identityOwnerId:true}}}}}}}}} satisfies Prisma.FoodProductInclude;
export type LoadedProduct=Prisma.FoodProductGetPayload<{include:typeof productInclude}>;
export function readyKitchen(p:LoadedProduct){const k=p.meal.kitchen;return k.verificationStatus==="APPROVED"&&k.isAcceptingOrders&&k.mother.verificationStatus==="APPROVED"&&k.mother.user.status==="ACTIVE";}
export function availableProduct(p:LoadedProduct,at=new Date()){return p.isActive&&p.meal.isAvailable&&readyKitchen(p)&&p.stockCount>=p.minimumQuantity&&(p.preparationMode!=="READY"||(p.readyUntil!==null&&p.readyUntil>at));}
export function assertProductSlot(p:LoadedProduct,date:Date,now=new Date()){if(!validProductSlot(date,p.preparationMode==="READY"?0:p.preparationMinutes,now))throw new MarketError("Choose delivery 06:00–21:00 IST, at least preparation time plus 30 minutes ahead, within seven days.");if(p.preparationMode==="READY"&&(!p.readyUntil||date>p.readyUntil))throw new MarketError("Choose delivery before this prepared batch expires, or ask the kitchen for another batch.");}
export function assertProductArea(p:LoadedProduct,a:{city:string;latitude:unknown;longitude:unknown}){const k=p.meal.kitchen;if(a.latitude==null||a.longitude==null||k.latitude==null||k.longitude==null)throw new MarketError("Set the customer delivery pin and kitchen pickup pin first.");if(!withinCustomerDeliveryArea(a,k))throw new MarketError("This kitchen does not deliver to your saved address.");}
export function productView(p:LoadedProduct){return {id:p.id,hasImage:hasProductPhoto(p.meal.imageUrl),photoVerified:p.photoVerified===true&&!!p.photoVerificationHash&&p.photoVerificationHash===productPhotoFingerprint(p.meal.imageUrl,p.meal.name,p.category,p.meal.description),diet:p.meal.category,category:p.category,name:p.meal.name,description:p.meal.description,ingredients:p.meal.ingredients,allergens:p.meal.allergens,price:Number(p.meal.price),unitLabel:p.unitLabel,stock:p.stockCount,minQuantity:p.minimumQuantity,mode:p.preparationMode,prepMinutes:p.preparationMinutes,storage:p.storageInstructions,shelfLifeHours:p.shelfLifeHours,readyUntil:p.readyUntil?.toISOString(),published:availableProduct(p),active:p.isActive,updatedAt:p.updatedAt.toISOString(),kitchen:p.meal.kitchen.name,kitchenId:p.meal.kitchenId,locality:p.meal.kitchen.locality,city:p.meal.kitchen.city};}
export async function getProductCatalog(userId:string,includeBrowse=false,addressId?:string){
 const {mothers}=await linkedOrderParties(userId);
 const browse=async()=>{
  if(!includeBrowse)return [];
  const rows=await prisma.foodProduct.findMany({where:{isActive:true,meal:{isAvailable:true,kitchen:{motherId:{notIn:mothers},verificationStatus:"APPROVED",isAcceptingOrders:true,mother:{verificationStatus:"APPROVED",user:{status:"ACTIVE"}}}}},include:productInclude,orderBy:{createdAt:"desc"},take:100});
  return rows.filter(p=>availableProduct(p)).map(p=>({...productView(p),serviceable:false,deliveryAvailable:false}));
 };
 const address=await prisma.address.findFirst({where:{userId,id:addressId},orderBy:savedAddressOrder});
 if(!address)return {products:await browse(),needsPin:true};
 const city=address.city.trim(),location=await customerDiscoveryLocation(address),pin=location?.point,needsPin=location?.basis!=="saved_pin";
 const [products,agents]=await Promise.all([
  prisma.foodProduct.findMany({where:{isActive:true,meal:{kitchen:{motherId:{notIn:mothers},...(pin?customerDeliveryBounds(pin):{city:{contains:city,mode:"insensitive"}})}}},include:productInclude,orderBy:{createdAt:"desc"},take:100}),onlineCouriers()
 ]);
 const local=products.filter(p=>(pin?withinCustomerDeliveryArea(pin,p.meal.kitchen):p.meal.kitchen.city.trim().toLowerCase()===city.toLowerCase())&&availableProduct(p)).map(p=>{
  const eligibility=catalogueDeliveryEligibility(location,p.meal.kitchen);
  const serviceable=eligibility.canDeliver, courierOnline=agents.some(a=>fleetPickupAllowed(p.meal.kitchen,a)&&courierCovers(a,p.meal.kitchen));
  return {...productView(p),serviceable,postcodeEligible:eligibility.postcodeEligible,courierOnline,deliveryAvailable:serviceable&&courierOnline};
 });
 return {needsPin,deliveryArea:[address.locality,city].filter(Boolean).join(", "),products:local.length?local:await browse()};
}
export async function productRequests(user:{id:string;role:string}){return prisma.productRequest.findMany({where:{...(user.role==="CUSTOMER"?{customerId:user.id}:user.role==="MOTHER"?{product:{meal:{kitchen:{mother:{userId:user.id}}}}}:{}),...(user.role==="ADMIN"?{}:{OR:[{orderId:null},{order:{subscriptionId:null}}]})},include:{product:{select:{unitLabel:true,meal:{select:{name:true,kitchen:{select:{name:true}}}}}},customer:{select:{name:true}},order:{select:{orderNumber:true,status:true}}},orderBy:{createdAt:"desc"},take:60});}

export function productTerms(p:LoadedProduct){return createHash("sha256").update(JSON.stringify([p.meal.name,p.meal.category,Number(p.meal.price),p.unitLabel,p.preparationMode,p.preparationMinutes,p.minimumQuantity,p.meal.ingredients,p.meal.allergens,p.storageInstructions,p.shelfLifeHours,p.readyUntil?.toISOString()??null])).digest("hex");}
