import {riderShareCode} from "./rider-share-code";
import {prisma} from "./prisma";
import {isLocalAuthMode} from "./local-auth-mode";
import type {SessionUser} from "./auth";

const prefixes={CUSTOMER:"C",MOTHER:"M",ADMIN:"A"} as const;

// Display only. Never use a contact ID to authorize a request or as an OTP.
// Profiles have separate user IDs. Preserve the exact existing rider code.
export async function profileContact(user:Pick<SessionUser,"id"|"role"|"status">){
 if(user.status!=="ACTIVE"||isLocalAuthMode())return null;
 try{
  if(user.role==="DELIVERY_AGENT"){
   const agent=await prisma.deliveryAgentProfile.findUnique({where:{userId:user.id},select:{id:true}});
   return agent?riderShareCode(agent.id):null;
  }
  const prefix=prefixes[user.role];
  if(!prefix)return null;
  for(let attempt=0;attempt<=5;attempt++){
   const current=await prisma.profileContactId.findUnique({where:{userId:user.id},select:{code:true}});
   if(current)return current.code.startsWith(prefix)?current.code:null;
   if(attempt===5)break;
   const code=prefix+riderShareCode(attempt?user.id+"-"+attempt:user.id).slice(1);
   const result=await prisma.profileContactId.createMany({data:[{userId:user.id,code}],skipDuplicates:true});
   if(result.count===1)return code;
  }
 }catch{ /* A missing migration must not interrupt profile access. */ }
 return null;
}
