import type {CustomerKitchen,KitchenMeal} from "./customer-kitchen-types";

export type HighlightKitchen={id:string;name:string;isFavorite:boolean;fresh:boolean;meal:{name:string;price:number;deliveryContribution?:number;serviceDate:string}};
export function selectCustomerHighlightKitchens(kitchens:CustomerKitchen[],diet:string,mode:string){
 const matches=(meal:KitchenMeal)=>meal.servings>0&&(mode==="all"||mode==="once"&&meal.oneTimeOnly===true||mode==="subscription"&&!meal.oneTimeOnly)&&(diet==="all"||diet==="vegetarian"&&["VEGETARIAN","VEGAN"].includes(meal.category)||diet==="non-vegetarian"&&!["VEGETARIAN","VEGAN"].includes(meal.category));
 const candidates=kitchens.filter(k=>(k.canDeliver||k.postcodeEligible)&&k.distanceKm!=null&&k.meals.some(matches)).sort((a,b)=>(a.distanceKm??Infinity)-(b.distanceKm??Infinity));
 const newest=candidates.filter(k=>k.joinedAt!=null).sort((a,b)=>b.joinedAt!-a.joinedAt!)[0];
 const recommended=candidates.find(k=>k.isFavorite)??newest??candidates[0];
 const card=(k:CustomerKitchen|undefined):HighlightKitchen|null=>{
   const meal=k?.meals.filter(matches).sort((a,b)=>a.serviceDate.localeCompare(b.serviceDate)||a.deliveryTime.localeCompare(b.deliveryTime))[0];
   return k&&meal?{id:k.id,name:k.name,isFavorite:Boolean(k.isFavorite),fresh:Boolean(k.joinedAt),meal:{name:meal.name,price:meal.price,deliveryContribution:meal.deliveryContribution,serviceDate:meal.serviceDate}}:null;
 };
 return {recommended:card(recommended),newKitchen:card(newest?.id!==recommended?.id?newest:undefined)};
}
export type HighlightOrder={id:string;items:{mealName:string;quantity:number}[];status:string;kitchenName:string;scheduledFor:string;href:string;paymentDue:boolean};
export type HighlightNotice={title:string;createdAt:string};
export function highlightPriority({order,hasPin,offer,notice,newKitchen}:{order:HighlightOrder|null;hasPin:boolean;offer:unknown;notice:HighlightNotice|null;newKitchen:HighlightKitchen|null}){
 const first=order?"order":!hasPin?"address":offer?"offer":"browse";
 const latest=notice?"notice":offer&&first!=="offer"?"offer":newKitchen?"kitchen":"store";
 return {first,latest};
}

const customerActiveStatusLabels:Record<string,string>={ORDER_PLACED:"Order placed",CONFIRMED:"Confirmed",ASSIGNED_TO_MOTHER:"Assigned to kitchen",PREPARING:"Preparing",READY_FOR_PICKUP:"Ready for pickup",DELIVERY_ASSIGNED:"Delivery assigned",PICKED_UP:"Picked up",OUT_FOR_DELIVERY:"Out for delivery"};
export function customerActiveOrderStatus(status:string,paymentDue:boolean){return paymentDue?"Payment pending":customerActiveStatusLabels[status]??"Status";}

export type HighlightBooking={id:string;status:string;summary:{mode:string;trips:{kitchen:string;meals:string[]}[]}};
export function customerBookingStatus(booking:HighlightBooking){return booking.status==="ACCEPTED"?(booking.summary.mode==="delivery"?"Confirm order":"Payment pending"):"Awaiting kitchen approval";}
