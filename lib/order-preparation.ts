export function paymentBlocksPreparation(nextStatus:string,paymentStatus:string){
 return ["CONFIRMED","PREPARING","READY_FOR_PICKUP"].includes(nextStatus)&&paymentStatus!=="CAPTURED";
}
