export const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isFinalOrder=(status:string)=>["DELIVERED","CANCELLED","FAILED"].includes(status);
export function roleInbox(role:string){return role==="MOTHER"?"/mother/dashboard#incoming-orders":role==="DELIVERY_AGENT"?"/delivery/dashboard#delivery-jobs":role==="ADMIN"?"/admin/orders":"/customer/orders";}
export function orderUpdatePath(orderId:string){if(!uuidPattern.test(orderId))throw new Error("Invalid order reference");return "/order-updates/"+orderId;}
export function notificationTarget(role:string,order?:{id:string;orderNumber:string;status:string;deliveryId?:string;assignedToRider?:boolean;offeredToRider?:boolean}){
  if(!order||!uuidPattern.test(order.id))return {href:roleInbox(role),action:"VIEW_UPDATES"};
  if(role==="ADMIN")return {href:"/admin/orders?q="+encodeURIComponent(order.orderNumber),action:"VIEW_ORDER"};
  if(role==="DELIVERY_AGENT"){
    if(order.assignedToRider&&order.deliveryId&&uuidPattern.test(order.deliveryId)&&!isFinalOrder(order.status))return {href:"/delivery/dashboard?delivery="+order.deliveryId+"#job-"+order.deliveryId,action:"VIEW_DELIVERY"};
    if(order.offeredToRider&&!isFinalOrder(order.status))return {href:"/delivery/dashboard?offer="+order.id+"#delivery-jobs",action:order.status==="READY_FOR_PICKUP"?"VIEW_OFFER":"VIEW_SCHEDULE"};
    return {href:roleInbox(role),action:"VIEW_UPDATES"};
  }
  return {href:orderUpdatePath(order.id),action:"VIEW_ORDER"};
}
export function safeOrderReturn(value:unknown){return typeof value==="string"&&value.startsWith("/order-updates/")&&uuidPattern.test(value.slice("/order-updates/".length))?value:null;}
