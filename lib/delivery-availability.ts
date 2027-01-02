import {fleetPickupAllowed} from "./kitchen-delivery-policy";
import {prisma} from "@/lib/prisma";
import {courierCovers} from "@/lib/courier-offers";
import type {Prisma} from "@/app/generated/prisma/client";

export const NO_COURIER_MESSAGE = "Currently no delivery agents are online for this kitchen. Products remain visible; please book when a delivery partner is available. Existing subscribed orders remain scheduled.";
export type PickupArea = {id?:string;ownFleet?:boolean;city:string;latitude:unknown;longitude:unknown};
// Only the exact isolated release QA preview may use the seeded synthetic rider.
// Production and every other preview continue to exclude synthetic accounts.
function releaseQaCourierFixture(){
 if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="preview/order-history-20270102"||process.env.PAUSTIK_ISOLATED_QA!=="1")return false;
 try{const url=new URL(process.env.DATABASE_URL??"");return url.protocol==="postgresql:"&&url.pathname==="/neondb"&&["ep-frosty-recipe-bb6g6uje.c-15.us-east-1.aws.neon.tech","ep-frosty-recipe-bb6g6uje-pooler.c-15.us-east-1.aws.neon.tech"].includes(url.hostname);}catch{return false;}
}
export async function onlineCouriers(db:Pick<Prisma.TransactionClient,"deliveryAgentProfile"> = prisma){
 return db.deliveryAgentProfile.findMany({where:{isAvailable:true,verificationStatus:"APPROVED",user:{status:"ACTIVE",email:releaseQaCourierFixture()?{equals:"qa-release-customer@paustik.invalid"}:{not:{endsWith:"@paustik.invalid"}}}},select:{fleetKitchenId:true,isAvailable:true,serviceCity:true,serviceLatitude:true,serviceLongitude:true,serviceRadiusMeters:true}});
}
export async function hasOnlineCourier(kitchen:PickupArea, db:Pick<Prisma.TransactionClient,"deliveryAgentProfile"> = prisma){
 return (await onlineCouriers(db)).some(agent=>fleetPickupAllowed(kitchen,agent)&&courierCovers(agent,kitchen));
}
