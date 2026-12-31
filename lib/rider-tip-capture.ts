import {splitRiderTip} from "./rider-tip-policy";

type Intent = {
 payerId:string; riderId:string; amountPaise:number; providerOrderId:string|null;
 providerMode:string; riderNetPaise:number; platformSharePaise:number;
};

export function verifyHeldTip(intent:Intent, delivery:{riderId:string;payers:string[]},
 evidence:{orderId:string;amount:unknown;refunded:unknown}){
 const split=splitRiderTip(intent.amountPaise);
 if(intent.providerMode!=="test" || intent.providerOrderId!==evidence.orderId ||
    intent.amountPaise!==evidence.amount || evidence.refunded!==0 ||
    split.riderNetPaise!==intent.riderNetPaise || split.platformSharePaise!==intent.platformSharePaise ||
    intent.riderId!==delivery.riderId || intent.payerId===intent.riderId ||
    !delivery.payers.includes(intent.payerId)) throw Error("UNVERIFIED");
}
