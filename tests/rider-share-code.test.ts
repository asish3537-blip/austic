import test from "node:test";
import assert from "node:assert/strict";
import {riderShareCode,normalizeRiderShareCode,resolveRiderShareCode} from "../lib/rider-share-code";
import type {Prisma} from "../app/generated/prisma/client";
test("rider code is a stable eight-character identifier, not a UUID or security credential",()=>{
 const id="f0769d20-6ef3-48f0-83b0-9693d128d765";
 assert.match(riderShareCode(id),/^S\d{6}[A-Z]$/);assert.equal(riderShareCode(id),riderShareCode(id.toUpperCase()));
 assert.equal(normalizeRiderShareCode("s१२३ ୪୫୬a"),"S123456A");
});
test("rider code lookup rejects missing and ambiguous codes",async()=>{
 let hits:{id:string}[]=[];
 const tx={$queryRaw:async()=>hits} as unknown as Prisma.TransactionClient;
 assert.equal(await resolveRiderShareCode(tx,"abc"),null);
 assert.equal(await resolveRiderShareCode(tx,"S123456A"),null);
 hits=[{id:"one"}];assert.equal(await resolveRiderShareCode(tx,"S123456A"),"one");
 hits.push({id:"two"});assert.equal(await resolveRiderShareCode(tx,"S123456A"),null);
});
