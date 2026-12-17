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
