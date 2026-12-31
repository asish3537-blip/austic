import {createHmac,timingSafeEqual} from "node:crypto";

type Trip={customer:string;rider:string;order:string;payment:string;paise:number};
function signature(trip:Trip,expires:number,key:string){
 if(!/^[a-f0-9]{64}$/i.test(key)||!Number.isSafeInteger(trip.paise)||trip.paise<=0)throw Error("Invalid wallet authorization");
 return createHmac("sha256",Buffer.from(key,"hex"))
  .update(JSON.stringify(["paustik-pay-v1",trip.customer,trip.rider,trip.order,trip.payment,trip.paise,expires])).digest("base64url");
}
export function issueWalletQr(trip:Trip,key:string,now=Date.now()){
 const expires=now+60000;
 return {token:"PP1."+expires+"."+signature(trip,expires,key),expires};
}
export function matchesWalletQr(token:string,trip:Trip,key:string,now=Date.now()){
 const parts=/^PP1\.(\d{13})\.([A-Za-z0-9_-]{43})$/.exec(token);
 if(!parts||Number(parts[1])<=now||Number(parts[1])>now+60000)return false;
 return timingSafeEqual(Buffer.from(parts[2]),Buffer.from(signature(trip,Number(parts[1]),key)));
}
