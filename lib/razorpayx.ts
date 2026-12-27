import "server-only";
import {allowedPayoutKey} from "./payout-mode";
import { createHash } from "node:crypto";
import type { Config } from "./razorpayx-protocol";
export { registerBeneficiary,payoutPayload,submitProviderPayout,fetchProviderPayout,verifyProviderPayout } from "./razorpayx-protocol";
export function payoutConfig():Config|null{
  const id=process.env.RAZORPAYX_KEY_ID?.trim(),secret=process.env.RAZORPAYX_KEY_SECRET?.trim(),account=process.env.RAZORPAYX_ACCOUNT_NUMBER?.trim();
  const limit=Number(process.env.RAZORPAYX_MAX_PAYOUT_PAISE);
  if(!id||!allowedPayoutKey(id,process.env)||!secret||!account||!/^[0-9A-Za-z]{6,40}$/.test(account)||!Number.isSafeInteger(limit)||limit<100)return null;
  return {id,secret,account,limit,scope:createHash("sha256").update(id+":"+account).digest("hex"),enabled:process.env.RAZORPAYX_PAYOUTS_ENABLED==="true"};
}
