import {createCipheriv,createDecipheriv,randomBytes} from "node:crypto";
import {parseUpi} from "./upi-address";
export {parseUpi,amountQr} from "./upi-address";
export const manualScope="manual-upi:v1";
export function manualConfig(env:Record<string,string|undefined>=process.env){
 const key=env.MANUAL_UPI_ENCRYPTION_KEY??"";
 const limit=Number(env.MANUAL_UPI_MAX_PAISE);
 return env.MANUAL_UPI_ENABLED==="true"&&/^[0-9a-fA-F]{64}$/.test(key)&&Number.isSafeInteger(limit)&&limit>=100&&limit<=1_000_000?{key:Buffer.from(key,"hex"),scope:manualScope,limit:Math.min(limit,500_000)}:null;
}
export function encryptUpi(key:Buffer,id:string,userId:string,vpa:string){
 const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",key,iv);
 cipher.setAAD(Buffer.from(id+":"+userId));
 return [iv.toString("hex"),Buffer.concat([cipher.update(vpa,"utf8"),cipher.final()]).toString("hex"),cipher.getAuthTag().toString("hex")].join(".");
}
export function decryptUpi(key:Buffer,id:string,userId:string,encrypted:string){
 const [iv,value,tag,...extra]=encrypted.split(".");
 if(extra.length||!iv||!value||!tag)throw new Error("INVALID_UPI");
 const cipher=createDecipheriv("aes-256-gcm",key,Buffer.from(iv,"hex"));
 cipher.setAAD(Buffer.from(id+":"+userId));cipher.setAuthTag(Buffer.from(tag,"hex"));
 return parseUpi(Buffer.concat([cipher.update(Buffer.from(value,"hex")),cipher.final()]).toString("utf8"));
}
export function canonicalUtr(value:string){
 const reference=value.trim().toUpperCase();
 if(!/^[A-Z0-9]{12,35}$/.test(reference))throw new Error("INVALID_REFERENCE");
 return reference;
}

export function weeklyRequestAllowed(netPaise:number,limit:number){
 return Number.isSafeInteger(netPaise)&&netPaise>=100&&Number.isSafeInteger(limit)&&netPaise<=Math.min(limit,500_000);
}
