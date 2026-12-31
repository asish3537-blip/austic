import test from "node:test";
import assert from "node:assert/strict";
import {issueWalletQr,matchesWalletQr} from "../lib/paustik-pay-qr";
const trip={customer:"buyer",rider:"assigned",order:"meal",payment:"pending",paise:29300};
const key="ab".repeat(32), now=1800000000000;
test("wallet QR binds current order, amount, payer, assigned rider and payment without exposing identifiers",()=>{
 const {token}=issueWalletQr(trip,key,now);
 assert.doesNotMatch(token,/buyer|assigned|meal|pending/);
 assert.ok(matchesWalletQr(token,trip,key,now+59999));
 for(const change of [{customer:"other"},{rider:"other"},{order:"other"},{payment:"other"},{paise:29299}])
  assert.equal(matchesWalletQr(token,{...trip,...change},key,now),false);
 assert.equal(matchesWalletQr(token,trip,key,now+60000),false);
 assert.equal(matchesWalletQr(token,trip,key,now-1),false);
 assert.equal(matchesWalletQr(token+"a",trip,key,now),false);
 assert.throws(()=>issueWalletQr(trip,"",now));
});
