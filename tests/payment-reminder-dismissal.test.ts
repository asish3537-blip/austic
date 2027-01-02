import assert from "node:assert/strict";
import test from "node:test";
import {dismissPaymentReminder,paymentReminderDismissed} from "../lib/payment-reminder-dismissal";
function storage(){const values=new Map<string,string>();return {getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);}};}
test("explicit payment reminder dismissal survives a reload but not a different payment or newly paid notification",()=>{
 const saved=storage();dismissPaymentReminder(saved,"payment:first");
 assert.equal(paymentReminderDismissed(saved,"payment:first"),true);
 assert.equal(paymentReminderDismissed(saved,"payment:second"),false);
 assert.equal(paymentReminderDismissed(saved,"paid:first"),false);
 assert.equal(paymentReminderDismissed(saved,"tracking:first"),false);
 dismissPaymentReminder(saved,"rider-offer:first");assert.equal(paymentReminderDismissed(saved,"rider-offer:first"),false);
});
test("broken browser storage does not prevent dismissal or other alerts",()=>{
 const broken={getItem(){throw Error("denied")},setItem(){throw Error("denied")}};
 assert.doesNotThrow(()=>dismissPaymentReminder(broken,"payment:first"));
 assert.equal(paymentReminderDismissed(broken,"payment:first"),false);
});
