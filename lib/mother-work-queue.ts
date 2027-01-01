import {indiaDate} from "./service-windows";

export type KitchenOrderWork = {id:string;status:string;cod?:boolean;paymentStatus:string;scheduledFor:string;quantity:number};
export type KitchenWorkStage = "accept"|"prepare"|"pickup"|"onway"|"payment"|"other";
export const kitchenStages:KitchenWorkStage[]=["accept","prepare","pickup","onway","payment","other"];
export const kitchenStageLabels:Record<KitchenWorkStage,string>={accept:"To accept",prepare:"To prepare",pickup:"Pickup",onway:"On the way",payment:"Awaiting payment",other:"Other orders"};
export function kitchenOrderStage(order:KitchenOrderWork):KitchenWorkStage {
 const payable=order.cod||order.paymentStatus==="CAPTURED";
 if(order.status==="ORDER_PLACED")return payable?"accept":"payment";
 if(order.status==="CONFIRMED")return payable?"prepare":"payment";
 if(order.status==="PREPARING")return "prepare";
 if(["READY_FOR_PICKUP","DELIVERY_ASSIGNED"].includes(order.status))return "pickup";
 if(["PICKED_UP","OUT_FOR_DELIVERY"].includes(order.status))return "onway";
 return "other";
}
export function kitchenWorkCounts(orders:KitchenOrderWork[],today:string){
 const counts:Record<KitchenWorkStage,number>={accept:0,prepare:0,pickup:0,onway:0,payment:0,other:0};
 for(const item of orders)if(indiaDate(new Date(item.scheduledFor))<=today)counts[kitchenOrderStage(item)]++;
 return counts;
}
export function sortKitchenOrders<T extends KitchenOrderWork>(orders:T[]){
 return [...orders].sort((a,b)=>kitchenStages.indexOf(kitchenOrderStage(a))-kitchenStages.indexOf(kitchenOrderStage(b))||a.scheduledFor.localeCompare(b.scheduledFor)||a.id.localeCompare(b.id));
}
export const KITCHEN_ORDER_PAGE_SIZE=30;
export const KITCHEN_ORDER_MAX=150;
export function kitchenOrderLimit(value:string|null){
 if(!value||!/^\d+$/.test(value))return KITCHEN_ORDER_PAGE_SIZE;
 return Math.max(KITCHEN_ORDER_PAGE_SIZE,Math.min(KITCHEN_ORDER_MAX,Number(value)));
}
