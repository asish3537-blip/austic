import {ASAP_INITIAL_RUPEES} from "./asap-rules";
export function asapDiscount(kind:string,firstOnly:boolean,saving:number){
 if(kind!=="DELIVERY"||firstOnly||!Number.isFinite(saving)||saving<=0||saving>ASAP_INITIAL_RUPEES)return 0;
 return Math.round(saving*100);
}
export function routeCash(fare:number,discountPaise:number){
 if(!Number.isSafeInteger(discountPaise)||discountPaise<0||discountPaise>fare*100)throw Error("Invalid discount");
 return (fare*100-discountPaise)/100;
}
