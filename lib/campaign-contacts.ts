import {createHash} from "node:crypto";
import {offersEmailConsent} from "./customer-email-kinds";

// Use the PostgreSQL account UUID as the stable source. Do not expose it as a credential.
export function contactKey(id:string){
 return "pk_"+createHash("sha256").update("paustik/contact/v1/"+id).digest("hex").slice(0,32);
}
export const subscriberWhere={role:"CUSTOMER",status:"ACTIVE",emailVerifiedAt:{not:null},
 NOT:{email:{endsWith:"@paustik.invalid",mode:"insensitive"}},notifications:{some:{kind:offersEmailConsent}}} as const;

export function subscriberCsv(rows:{id:string;email:string}[]){
 const lines=["contact_id,email"];
 for(const row of rows){
  const email=row.email.trim();
  if(!email||/^[=+@-]|[\r\n\t]/.test(email)||email.toLowerCase().endsWith("@paustik.invalid"))continue;
  lines.push(contactKey(row.id)+',"' + email.replaceAll('"','""')+'"');
 }
 return {body:lines.join("\r\n")+"\r\n",count:lines.length-1};
}
