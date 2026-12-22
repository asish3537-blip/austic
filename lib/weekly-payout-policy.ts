import { z } from "zod";
const dayMs=86400000, ist=19800000;
/** The current Monday 00:00 IST; earlier completed deliveries form the weekly balance. */
export function weeklyPayoutCutoff(now=new Date()){
  const shifted=new Date(now.getTime()+ist);
  shifted.setUTCHours(0,0,0,0);
  const mondayOffset=(shifted.getUTCDay()+6)%7;
  return new Date(shifted.getTime()-mondayOffset*dayMs-ist);
}
export const beneficiaryInput=z.discriminatedUnion("kind",[
  z.object({kind:z.literal("BANK"),name:z.string().trim().min(3).max(50),accountNumber:z.string().trim().regex(/^\d{6,35}$/),ifsc:z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/)}).strict(),
  z.object({kind:z.literal("UPI"),vpa:z.string().trim().toLowerCase().max(100).regex(/^[a-z0-9._-]{2,}@[a-z0-9.-]{2,}$/)}).strict(),
]);
export type BeneficiaryInput=z.infer<typeof beneficiaryInput>;
export function maskedBeneficiary(input:BeneficiaryInput){
  return input.kind==="BANK"?"Bank •••• "+input.accountNumber.slice(-4)+" · "+input.ifsc:"UPI "+input.vpa.slice(0,2)+"•••@"+input.vpa.split("@")[1];
}
export function toPaise(value:{toString():string}|number|string){
  const str=value.toString();
  if(!/^\d+(\.\d{1,2})?$/.test(str))throw new Error("INVALID_AMOUNT");
  const [whole,fraction=""]=str.split(".");
  const paise=Number(whole)*100+Number(fraction.padEnd(2,"0"));
  if(!Number.isSafeInteger(paise))throw new Error("INVALID_AMOUNT");
  return paise;
}
export function summarizeEarnings(rows:{grossAmount:{toString():string};commissionAmount:{toString():string};netAmount:{toString():string}}[]){
  let gross=0,commission=0,net=0;
  for(const row of rows){
    const g=toPaise(row.grossAmount),c=toPaise(row.commissionAmount),n=toPaise(row.netAmount);
    if(g-c!==n||n<=0)throw new Error("INVALID_AMOUNT");
    gross+=g;commission+=c;net+=n;
  }
  if(!Number.isSafeInteger(net)||!Number.isSafeInteger(gross)||!Number.isSafeInteger(commission))throw new Error("INVALID_AMOUNT");
  return {gross,commission,net};
}
export function payoutState(status:string){
  if(status==="processed")return "PAID" as const;
  if(["failed","reversed","cancelled","rejected"].includes(status))return "FAILED" as const;
  return "PROCESSING" as const; // Unknown or non-terminal state never releases money.
}
export const payoutReference=(id:string)=>id.replaceAll("-","");
