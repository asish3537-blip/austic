import test from "node:test";
import assert from "node:assert/strict";
import { cancellationRefundSplit } from "../lib/cancellation-refund-split";
import { blockingPayout,payoutRolePrefix,requestRole } from "../lib/payout-request";
test("source refund sends gateway amount to original method and wallet portion to wallet",()=>{
  assert.deepEqual(cancellationRefundSplit(2500,10000,500,"source"),{walletPaise:2500,gatewayPaise:9500,totalPaise:12000,feePaise:500});
});
test("customer can choose wallet credit for a captured live payment",()=>{
  assert.deepEqual(cancellationRefundSplit(2500,10000,500,"wallet"),{walletPaise:12000,gatewayPaise:0,totalPaise:12000,feePaise:500});
});
test("kitchen cancellation has no fee and wallet-funded money never becomes a bank refund",()=>{
  assert.deepEqual(cancellationRefundSplit(8000,0,0,"source"),{walletPaise:8000,gatewayPaise:0,totalPaise:8000,feePaise:0});
  assert.deepEqual(cancellationRefundSplit(300,100,500,"source"),{walletPaise:0,gatewayPaise:0,totalPaise:0,feePaise:400});
  assert.throws(()=>cancellationRefundSplit(-1,100,0,"source"));
});
test("an outstanding request blocks duplicate payout requests for the same role and unassigned legacy records require review",()=>{
 const p={idempotencyKey:payoutRolePrefix("MOTHER")+"uuid",status:"PENDING"};
 assert.equal(requestRole(p.idempotencyKey),"MOTHER");assert.equal(blockingPayout("MOTHER",[p]),true);
 assert.equal(blockingPayout("DELIVERY_AGENT",[p]),false);assert.equal(blockingPayout("DELIVERY_AGENT",[{idempotencyKey:null,status:"APPROVED"}]),true);
 assert.equal(blockingPayout("MOTHER",[{...p,status:"CANCELLED"}]),false);
});
