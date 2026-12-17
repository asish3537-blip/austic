import test from "node:test";
import assert from "node:assert/strict";
import {contactKey,subscriberWhere,subscriberCsv} from "../lib/campaign-contacts";
test("stable contact keys and consent-filtered campaign mapping",()=>{
 assert.equal(subscriberWhere.notifications.some.kind,"CUSTOMER_OFFERS_EMAIL_OPT_IN");
 assert.equal(subscriberWhere.role,"CUSTOMER");assert.equal(subscriberWhere.status,"ACTIVE");
 assert.deepEqual(subscriberWhere.emailVerifiedAt,{not:null});
 assert.notEqual(contactKey("one"),contactKey("two"));
 const rows=["a@example.com","=formula@example.org","x@paustik.invalid","x\ny@example.com"].map(email=>({email,id:"one"}));
 const csv=subscriberCsv(rows);
 assert.equal(csv.count,1);
 assert.equal(csv.body,'contact_id,email\r\n'+contactKey("one")+',"a@example.com"\r\n');
});

import {PrismaClient} from "../app/generated/prisma/client";
import {PrismaPg} from "@prisma/adapter-pg";


test("subscriber count, audience and export queries compile for PostgreSQL",async()=>{
 const adapter=new PrismaPg({connectionString:"postgresql://localhost:1/unused"});
 const connect=adapter.connect.bind(adapter);
 const queries:string[]=[];
 // Stop at the driver boundary. No database or real contact rows are used.
 adapter.connect=async()=>{
  const driver=await connect();
  driver.queryRaw=async query=>{queries.push(query.sql);throw new Error("SQL compiled")};
  return driver;
 };
 const client=new PrismaClient({adapter,log:[]});
 try{
  for(const where of [subscriberWhere,{...subscriberWhere,customerOrders:{none:{status:"DELIVERED" as const}}}]){
   await assert.rejects(client.user.count({where}),/SQL compiled/);
   await assert.rejects(client.user.findMany({where,select:{email:true,id:true}}),/SQL compiled/);
  }
  assert.equal(queries.length,4);
  for(const sql of queries)assert.match(sql,/ILIKE/i);
 }finally{await client.$disconnect()}
});
