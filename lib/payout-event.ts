import {validRazorpaySignature} from "./razorpay-signature";

// A signed event is a wake-up signal. Only the authenticated GET can change the ledger.
export function payoutEvent(raw:string,signature:string,secret:string){
  if(!secret||!validRazorpaySignature(raw,signature,secret))throw Error("BAD_SIGNATURE");
  const event=JSON.parse(raw);
  if(typeof event?.event!=="string"||!event.event.startsWith("payout."))return null;
  const entity=event.payload?.payout?.entity;
  if(typeof entity?.id!=="string"||!/^pout_[A-Za-z0-9]+$/.test(entity.id))throw Error("BAD_ID");
  const ref=entity.reference_id;
  if(typeof ref!=="string"||!/^[a-f0-9]{32}$/.test(ref))return null;
  return {id:ref.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,"$1-$2-$3-$4-$5"),providerId:entity.id as string};
}
