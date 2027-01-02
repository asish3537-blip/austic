// New plan enrolment is gated separately from existing one-time QR reservations.
// A switch affects new quotes only; it never disables an already authorized trip.
export const PAY_LATER_TRIP_FEE_PAISE = 500;
export const planPayLaterEnabled = () => process.env.PAUSTIK_PAY_LATER_PLANS === "1";
export function payLaterSelectionAllowed(lines:readonly {kind?:string;plan:boolean}[],planEnabled:boolean){
 return lines.length>0&&lines.every(line=>line.kind!=="product"&&(!line.plan||planEnabled));
}
export function payLaterTripFee(mode:"prepaid"|"delivery"){
 return mode==="delivery"?PAY_LATER_TRIP_FEE_PAISE:0;
}

// Only the versioned meal QR reservation may waive its collection surcharge.
// The server locks the reduced amount and gateway reference together; an open
// payment must always be reused at its original price, even if dispatch advances.
export function isQrAdvanceWindow(status:string){
 return ["ORDER_PLACED","CONFIRMED","ASSIGNED_TO_MOTHER","PREPARING","READY_FOR_PICKUP","DELIVERY_ASSIGNED"].includes(status);
}
function feePolicy(snapshot:unknown){
 if(!snapshot||typeof snapshot!=="object"||Array.isArray(snapshot))return null;
 const p=snapshot as Record<string,unknown>;
 return p.combinedMealVersion===1&&p.paymentMode==="COD"&&p.qrOnly===true&&p.singleMealCodVersion===1?p:null;
}
export function qrCollectionFeePaise(snapshot:unknown){
 return feePolicy(snapshot)?.collectionFeePaise===PAY_LATER_TRIP_FEE_PAISE?PAY_LATER_TRIP_FEE_PAISE:0;
}
export function isQrAdvancePriceLocked(snapshot:unknown){
 const p=feePolicy(snapshot);
 return p?.collectionFeePaise===0&&p.waivedCollectionFeePaise===PAY_LATER_TRIP_FEE_PAISE;
}
export function qrAdvanceWaiver(input:{snapshot:unknown;status:string;paymentStatus:string;totalPaise:number;duePaise:number;payment:{status:string;provider:string;idempotencyKey?:string|null;providerPaymentId?:string|null;weeklyPaymentId?:string|null}}){
 const {payment}=input;
 return isQrAdvanceWindow(input.status)&&input.paymentStatus==="PENDING"&&payment.status==="PENDING"&&payment.provider==="cash_on_delivery"&&!payment.idempotencyKey&&!payment.providerPaymentId&&!payment.weeklyPaymentId&&
 Number.isSafeInteger(input.totalPaise)&&input.totalPaise===input.duePaise&&input.duePaise>PAY_LATER_TRIP_FEE_PAISE?qrCollectionFeePaise(input.snapshot):0;
}
