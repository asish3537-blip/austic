import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {prisma} from "../lib/prisma";
import {lockWallet} from "../lib/marketplace-rules";
import {checkoutFunds} from "../lib/pilot-wallet";
import {allocateCredit} from "../lib/checkout-allocation";

test("two simultaneous checkouts reserve one credit and a replay cannot debit it again",async t=>{
 const url=new URL(process.env.DATABASE_URL!);
 assert.ok(process.env.PAUSTIK_LOCAL_POSTGRES==="true"&&url.hostname==="127.0.0.1"&&url.pathname==="/paustik_test"&&!process.env.VERCEL);
 const id=randomUUID();
 t.after(()=>prisma.$disconnect());
 await prisma.user.create({data:{id,name:"Isolated fixture",email:id+"@paustik.invalid",role:"CUSTOMER",passwordHash:"disabled"}});
 await prisma.walletLedgerEntry.create({data:{userId:id,direction:"CREDIT",amount:100.01,description:"Fixture",reference:id}});
 const spend=(key:string)=>prisma.$transaction(async tx=>{
  await lockWallet(tx,id);
  const reference=id+key;
  if(await tx.walletLedgerEntry.findUnique({where:{reference}}))return null;
  const {available}=await checkoutFunds(tx,id);
  const {walletApplied}=allocateCredit(80,available);
  await tx.walletLedgerEntry.create({data:{userId:id,direction:"DEBIT",amount:walletApplied,description:"Fixture",reference}});
  return walletApplied;
 });
 assert.deepEqual((await Promise.all([spend("a"),spend("b")])).sort((a,b)=>Number(a)-Number(b)),[20.01,80]);
 assert.equal(await spend("a"),null);
 const rows=await prisma.walletLedgerEntry.findMany({where:{userId:id,direction:"DEBIT"}});
 assert.equal(rows.reduce((sum,e)=>sum+Number(e.amount.mul(100)),0),10001);
});
