import {createHash} from "node:crypto";
import type {Prisma} from "@/app/generated/prisma/client";
// Public lookup identifier, NOT an authentication or handover credential.
// No migration/backfill: deterministic from the existing ID and independent of auth keys.
export function riderShareCode(id:string){
 const digest=createHash("sha256").update(id.toLowerCase()).digest();
 return "S"+(digest.readUInt32BE(0)%1_000_000).toString().padStart(6,"0")+String.fromCharCode(65+digest[4]%26);
}
export function normalizeRiderShareCode(value:string){return value.trim().toUpperCase().replace(/[\s-]/g,"").replace(/[०-९୦-୯]/g,d=>String(d.charCodeAt(0)-("०१२३४५६७८९".includes(d)?0x0966:0x0b66)));}
/** Fail closed on collisions, including an inactive/private rider. The old UUID
 * remains accepted for existing clients and as the rare collision fallback. */
export async function resolveRiderShareCode(tx:Prisma.TransactionClient,code:string){
 if(!/^S\d{6}[A-Z]$/.test(code))return null;
 // PostgreSQL sha256(bytea) is built in. Limit returned rows to two to detect ambiguity.
 const rows=await tx.$queryRaw<{id:string}[]>`SELECT id FROM paustik_marketplace.delivery_agent_profiles
 WHERE (('x' || substr(encode(sha256(convert_to(id::text,'UTF8')),'hex'),1,8))::bit(32)::bigint % 1000000)=${Number(code.slice(1,7))}::bigint
 AND (('x' || substr(encode(sha256(convert_to(id::text,'UTF8')),'hex'),9,2))::bit(8)::int % 26)=${code.charCodeAt(7)-65}::int LIMIT 2`;
 return rows.length===1?rows[0].id:null;
}
