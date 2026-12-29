import test from "node:test";
import assert from "node:assert/strict";
import {randomBytes,randomUUID} from "node:crypto";
import {manualConfig,parseUpi,encryptUpi,decryptUpi,canonicalUtr,amountQr} from "../lib/manual-upi";
test("UPI URI accepts only one canonical payee and discards submitted amount",()=>{
 assert.equal(parseUpi("upi://pay?pa=Test%40Bank&am=999.00&cu=INR"),"test@bank");
 for(const x of ["https://pay?pa=x@y","upi://pay?pa=aa@bb&pa=cc@dd","upi://pay?pa=bad","upi://pay/redirect?pa=aa@bb","upi://pay?pa=aa@bb#x"])assert.throws(()=>parseUpi(x));
 assert.equal(new URL(amountQr("test@bank",1425)).searchParams.get("am"),"14.25");
});
test("UPI destination ciphertext is authenticated to its user and record",()=>{
 const key=randomBytes(32),id=randomUUID(),owner=randomUUID(),secret=encryptUpi(key,id,owner,"test@bank");
 assert.ok(!secret.includes("test@bank"));assert.equal(decryptUpi(key,id,owner,secret),"test@bank");
 assert.throws(()=>decryptUpi(key,id,randomUUID(),secret));assert.throws(()=>decryptUpi(randomBytes(32),id,owner,secret));
});
test("manual payment is explicitly gated, with bounded payout and canonical receipt",()=>{
 assert.equal(manualConfig({}),null);assert.equal(manualConfig({MANUAL_UPI_ENABLED:"true",MANUAL_UPI_ENCRYPTION_KEY:"a".repeat(64),MANUAL_UPI_MAX_PAISE:"0"}),null);
 assert.equal(manualConfig({MANUAL_UPI_ENABLED:"true",MANUAL_UPI_ENCRYPTION_KEY:"a".repeat(64),MANUAL_UPI_MAX_PAISE:"1000"})?.limit,1000);
 assert.equal(canonicalUtr(" abcdef123456 "),"ABCDEF123456");assert.throws(()=>canonicalUtr("fake"));
});

import {splitRiderTip} from "../lib/rider-tip-policy";
test("approved tip split stays balanced to the paise and enforces ₹100 cap",()=>{
 assert.deepEqual(splitRiderTip(10000),{riderNetPaise:9000,platformSharePaise:1000});
 assert.deepEqual(splitRiderTip(105),{riderNetPaise:95,platformSharePaise:10});
 for(const bad of [99,10001,NaN,-1,100.1])assert.throws(()=>splitRiderTip(bad));
 for(let x=100;x<=10000;x++){const s=splitRiderTip(x);assert.equal(s.riderNetPaise+s.platformSharePaise,x);}
});
