import {prisma} from "@/lib/prisma";
import type {Prisma} from "@/app/generated/prisma/client";
export async function linkedOrderParties(userId:string,db:Prisma.TransactionClient=prisma){
 const user=await db.user.findUniqueOrThrow({where:{id:userId},select:{id:true,identityOwnerId:true}});
 const root=user.identityOwnerId??user.id;
 const users=await db.user.findMany({where:{OR:[{id:root},{identityOwnerId:root}]},select:{id:true,motherProfile:{select:{id:true}}}});
 const customers=users.map(u=>u.id),mothers=users.flatMap(u=>u.motherProfile?[u.motherProfile.id]:[]);
 return {customers,mothers,orderFilter:{customerId:{notIn:customers},motherId:{notIn:mothers}} satisfies Prisma.OrderWhereInput};
}
