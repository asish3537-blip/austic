import {createHash} from "node:crypto";

// Three provider-confirmed Test Mode captures from the 2026-12-30 isolated QA run.
// The shared merchant webhook must never credit them or retry them as missing sales.
// No order prefix, customer-supplied note, or amount alone can match this list.
const verified = new Set([
  "a97722b35ff803a97f3bb80d9a4fba341f5d7c9d78d528fa4641ab2be2df5342",
  "68588e76af1ba73e1adbdb7a955fb27330ae358212df75277748353d8724bfa4",
  "ce3ec276be31fd13e4ae408c349b54e986ef725a9e7888d6d20d6d72e62073b4",
]);

type Capture = {order_id:string;id:string;amount:unknown;currency:unknown};
export function isVerifiedQaCapture(p:Capture){
 if(p.currency!=="INR"||!Number.isSafeInteger(p.amount))return false;
 const key=[p.order_id,p.id,p.amount,p.currency].join("|");
 return verified.has(createHash("sha256").update(key).digest("hex"));
}
