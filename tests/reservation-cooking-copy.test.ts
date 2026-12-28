import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {planConfirmation} from "../lib/plan-confirmation";
import {translated} from "../lib/ui-translations";
import {paymentBlocksPreparation} from "../lib/order-preparation";

test("unpaid meal plans communicate reservation only and no cooking before payment",()=>{
 const pending=planConfirmation([{amountDue:100,paymentDueAt:"2027-01-01T12:00:00Z"}]);
 assert.match(pending.title,/reserved.*payment pending/i);
 assert.match(pending.body,/cooking starts after payment confirmation/i);
 assert.doesNotMatch(planConfirmation([{amountDue:0,paymentDueAt:"2027-01-01T12:00:00Z"}]).body,/reserved only/);
 for(const key of ["Reserve your meal days now. Cooking will begin only after payment is confirmed.","Reserved only · cooking has not started. Pay before the deadline to confirm your meal."]){
  for(const lang of ["hi","or"] as const)assert.notEqual(translated(key,lang),key);
 }
 assert.match(readFileSync("app/api/customer/subscriptions/route.ts","utf8"),/if \(parsed\.data\.cod\) throw new CheckoutError\("Weekly plans must be paid before cooking\."\)/);
 assert.equal(paymentBlocksPreparation("PREPARING","PENDING"),true);
 assert.equal(paymentBlocksPreparation("PREPARING","CAPTURED"),false);
});

import {canFulfil,isFulfillableCod,singleMealCodPolicy,fulfilmentFilter} from "../lib/cod";
import {reservationExpired} from "../lib/meal-dispatch-day";
test("only new marked single meals can be prepared while payment is due at delivery",()=>{
 const one={orderNumber:"PS-new",subscriptionId:null,policySnapshot:singleMealCodPolicy,paymentStatus:"PENDING"};
 assert.equal(canFulfil(one),true);
 assert.equal(isFulfillableCod({...one,subscriptionId:"weekly"}),false);
 assert.equal(canFulfil({...one,subscriptionId:"weekly"}),false);
 for(const paymentStatus of ["FAILED","REFUNDED","PARTIALLY_REFUNDED"])assert.equal(canFulfil({...one,paymentStatus}),false);
 assert.equal(canFulfil({...one,policySnapshot:{paymentMode:"COD"}}),false);
 assert.equal(reservationExpired({...one,orderedAt:new Date(0),weeklyPaymentDueAt:null}),false);
 assert.equal(reservationExpired({...one,subscriptionId:"weekly",policySnapshot:{reservationMinutes:120},orderedAt:new Date(0),weeklyPaymentDueAt:null}),true);
 assert.match(JSON.stringify(fulfilmentFilter),/singleMealCodVersion/);
 const route=readFileSync("app/api/delivery/jobs/[deliveryId]/route.ts","utf8");
 assert.match(route,/x.status==="DELIVERED" && delivery.order.paymentStatus!=="CAPTURED"/);
 assert.match(route,/Cash collection is no longer supported/);
 const order=readFileSync("app/api/marketplace/orders/route.ts","utf8");
 assert.match(order,/if\(parsed\.data\.cod\) return NextResponse\.json\(\{error:"Pay on delivery is only available for food products/);
 assert.match(order,/parsed.data.skipWallet \? \{available:0\}/);
});
