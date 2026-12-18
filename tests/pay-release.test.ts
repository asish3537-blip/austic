import test from "node:test";
import assert from "node:assert/strict";
import {brandedEmail} from "../lib/branded-email";
import {splitFood,retainedValue} from "../lib/settlement";
import {coinStatement,customerCoins,coinSavings} from "../lib/customer-coins";
import {reserveAsap,heldWallet,settleAsap,asapCredit} from "../lib/asap-credit";
import {coinAccount} from "../lib/coin-account";
import {routeCash} from "../lib/asap-coupon";
import {separateCharges} from "../lib/bill-lines";

test("price snapshot separates both shares and never counts missing partner payment as income",()=>{
 assert.deepEqual(splitFood(100),{kitchenNetPaise:9000,kitchenCommissionPaise:1000,platformFeePaise:700});
 assert.equal(retainedValue(116,0,90,29),-3);
 assert.equal(retainedValue(116,0,null,29),null);
 assert.throws(()=>splitFood(-1));
 assert.equal(splitFood(69.10).platformFeePaise,546);
});
test("email escapes customer names, separates transactions and offers",()=>{
 const message={category:"Bill",title:"<Alice>",intro:"A&B",path:"/customer/orders",action:"Orders",note:"Receipt"};
 const bill=brandedEmail(message);
 assert.ok(!bill.html.includes("<Alice>")&&bill.html.includes("&lt;Alice&gt;")&&bill.html.includes("A&amp;B"));
 assert.ok(bill.html.includes("751002")&&bill.text.includes("/privacy")&&!bill.headers);
 assert.throws(()=>brandedEmail({...message,path:"//example.com"}));
 const offer=brandedEmail({...message,unsubscribe:"abc"});
 assert.ok(offer.headers?.["List-Unsubscribe"].includes("/email/unsubscribe/abc"));
});
test("delivery coins cannot reduce food or be spent twice and release on cancellation or full refund",()=>{
 const welcome=customerCoins([]);
 assert.deepEqual(coinSavings(500,[0,2.50,9,0]),{discount:5,discounts:[0,2.5,2.5,0]});
 const row={status:"CONFIRMED",orderNumber:"a",paymentStatus:"PENDING",policySnapshot:{coinsUsed:500}};
 assert.equal(coinStatement(welcome,[row]).total,0);
 assert.equal(coinStatement(welcome,[{...row,status:"CANCELLED"}]).total,500);
 assert.equal(coinStatement(welcome,[{...row,paymentStatus:"REFUNDED"}]).total,500);
 assert.throws(()=>coinSavings(-1,[9]));
});
test("ASAP wallet hold and coin reservation are mutually exclusive and capped at fare",async()=>{
 let status="OFFERED", receipt:unknown, debit=0;
 const row={senderId:"c",id:"s",discountPaise:500};
 const tx={asapShipment:{findMany:async()=>[{...row,status}]},checkoutReceipt:{
 create:async({data}:{data:unknown})=>{receipt=data},findMany:async()=>[receipt],findUnique:async()=>receipt},
 order:{findMany:async()=>[]},walletLedgerEntry:{create:async({data}:{data:{amount:number}})=>{if(debit)throw Error("Duplicate reference");debit=data.amount}}} as never;
 assert.equal(asapCredit(9999),4900);
 assert.equal(routeCash(49,500),44);
 await reserveAsap(tx,"c","s","wallet",500);
 assert.equal(await heldWallet(tx,"c"),5);
 assert.equal((await coinAccount(tx,"c")).total,500);
 assert.equal(debit,0);
 status="CANCELLED";assert.equal(await heldWallet(tx,"c"),0);
 status="DELIVERED";await settleAsap(tx,row);
 assert.equal(await heldWallet(tx,"c"),0);assert.equal(debit,5);
 await assert.rejects(settleAsap(tx,row),/Duplicate/);
 await assert.rejects(settleAsap(tx,{...row,discountPaise:600}),/reservation/);
 await reserveAsap(tx,"c","s","coins",500);
 status="OFFERED";assert.equal((await coinAccount(tx,"c")).total,0);assert.equal(await heldWallet(tx,"c"),0);
 status="CANCELLED";assert.equal((await coinAccount(tx,"c")).total,500);
});
test("delivery quote checks available coins again at confirmation, including COD",async()=>{
 Object.assign(globalThis,{paustikPrisma:{dispatchPolicy:{findUnique:async()=>null}}});
 const {priceCheckout,inputHash,checkWalletQuote}=await import("../lib/checkout-pricing");
 const input={target:"meal",distanceKm:1,food:[100],cod:true,couponCode:"PAUSTIK:COINS"};
 let spent=false;
 const tx={asapShipment:{findMany:async()=>[]},order:{count:async()=>1,findMany:async({where}:{where:{discountAmount?:unknown}})=>spent&&where.discountAmount?[{status:"CONFIRMED",policySnapshot:{coinsUsed:500}}]:[]},
 checkoutQuote:{findUnique:async()=>({payload,customerId:"c",expiresAt:new Date(Date.now()+10000),inputHash:inputHash(input)})}} as never;
 const q=await priceCheckout(tx,"c",input);
 assert.equal(q.total,111);assert.equal(q.deliveryFee,9);assert.equal(q.coinsUsed,500);assert.equal(separateCharges(q)?.platform,7);
 assert.throws(()=>checkWalletQuote({...q,walletApplied:5},0,"quote"),/Wallet/);
 checkWalletQuote({...q,walletApplied:5},5,"quote");
 const payload=q;assert.deepEqual(await priceCheckout(tx,"c",input,"quote"),q);
 spent=true;await assert.rejects(priceCheckout(tx,"c",input,"quote"),/coin balance/);
 spent=false;await assert.rejects(priceCheckout(tx,"c",{...input,included:[true]}),/eligible delivery/);
});
