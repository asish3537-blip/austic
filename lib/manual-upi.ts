import {createCipheriv,createDecipheriv,randomBytes} from "node:crypto";
export const manualScope="manual-upi:v1";
export function manualConfig(env:Record<string,string|undefined>=process.env){
 const key=env.MANUAL_UPI_ENCRYPTION_KEY??"";
 const limit=Number(env.MANUAL_UPI_MAX_PAISE);
 return env.MANUAL_UPI_ENABLED==="true"&&/^[0-9a-fA-F]{64}$/.test(key)&&Number.isSafeInteger(limit)&&limit>=100&&limit<=1_000_000?{key:Buffer.from(key,"hex"),scope:manualScope,limit}:null;
}
export function parseUpi(value:string){
 let vpa=value.trim();
 if(/^upi:/i.test(vpa)){
  const url=new URL(vpa);
  if(url.protocol!=="upi:"||url.hostname!=="pay"||url.username||url.password||url.port||url.pathname||url.hash||url.searchParams.getAll("pa").length!==1)throw new Error("INVALID_UPI");
  vpa=url.searchParams.get("pa")!;
 }
 vpa=vpa.trim().toLowerCase();
 if(vpa.length>100||!/^[a-z0-9._-]{2,}@[a-z0-9.-]{2,}$/.test(vpa))throw new Error("INVALID_UPI");
 return vpa;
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
export function amountQr(vpa:string,paise:number){
 if(!Number.isSafeInteger(paise)||paise<=0)throw new Error("INVALID_AMOUNT");
 return "upi://pay?"+new URLSearchParams({pa:parseUpi(vpa),am:(paise/100).toFixed(2),cu:"INR"});
}
