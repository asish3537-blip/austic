export const ORDER_PHOTO_STAGES=["PREPARED","HANDOVER","DELIVERY"] as const;
export type OrderPhotoStage=typeof ORDER_PHOTO_STAGES[number];
export const orderPhotoLabels:Record<OrderPhotoStage,string>={PREPARED:"Prepared meal photo",HANDOVER:"Courier handover photo",DELIVERY:"Customer delivery photo"};
export function canUploadOrderPhoto(stage:OrderPhotoStage,status:string,paid:boolean,role="MOTHER",deliveryStatus?:string){
 if(!paid)return false;
 if(stage==="DELIVERY")return role==="DELIVERY_AGENT"&&status==="OUT_FOR_DELIVERY"&&deliveryStatus==="OUT_FOR_DELIVERY";
 return role==="MOTHER"&&(stage==="PREPARED"?["PREPARING","READY_FOR_PICKUP","DELIVERY_ASSIGNED"]:["READY_FOR_PICKUP","DELIVERY_ASSIGNED"]).includes(status);
}
// Retained for compatibility: handover photos are optional evidence, never transition gates.
export function requiredOrderPhoto(nextStatus:string):OrderPhotoStage|null{void nextStatus;return null;}
export function orderPhotoCaption(orderNumber:string,stage:OrderPhotoStage){return "Order "+orderNumber+" · "+(stage==="PREPARED"?"Prepared meal":stage==="HANDOVER"?"Courier handover":"Customer delivery");}
export function orderPhotoWhere(order:{kitchenId:string;orderNumber:string},stage:OrderPhotoStage){return {kitchenId:order.kitchenId,kind:"ORDER_"+stage,caption:orderPhotoCaption(order.orderNumber,stage)};}
export function publicPilotSnapshot(value:unknown):Record<string,unknown>{if(!value||typeof value!=="object"||Array.isArray(value))return{};const snapshot={...value as Record<string,unknown>};delete snapshot.photoEvidence;return snapshot;}
