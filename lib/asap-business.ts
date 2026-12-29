import {ASAP_LEGACY_MAX_RUPEES} from "./asap-rules";
import {indiaMinutes} from "./service-windows";

export function businessFee(fareRupees:number) {
  if (!Number.isSafeInteger(fareRupees) || fareRupees <= 0 || fareRupees > ASAP_LEGACY_MAX_RUPEES) throw Error("Invalid fare");
  return 500 + fareRupees * 10; // ₹5 base plus 10% of the final fare, in paise
}
export function businessSlot(now=new Date()) {
  const time=indiaMinutes(now);
  if(time>=840 && time<1020) return "businessAfternoon";
  if(time>=1230 && time<1320) return "businessEvening";
  return null;
}
export function businessConflict(now=new Date()) {
  return {status:"ASSIGNED" as const,acceptedAt:{not:null},order:{
    status:{notIn:["CANCELLED","FAILED","DELIVERED"] as ("CANCELLED"|"FAILED"|"DELIVERED")[]},
    scheduledFor:{lte:new Date(now.getTime()+3600000)}
  }};
}
