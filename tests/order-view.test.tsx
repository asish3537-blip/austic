import test from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {paymentFilter,historyFilter,matchesPayment,historyStatuses,paymentLabel} from "../lib/order-view";
import {OrderSummary} from "../components/order-browse";
import {repeatMealLink} from "../lib/order-actions";
test("payment filters never imply a retry for a processing or refunded payment",()=>{
 const states=["CAPTURED","PENDING","AUTHORIZED","FAILED","PARTIALLY_REFUNDED","REFUNDED"];
 assert.deepEqual(states.filter(s=>matchesPayment(s,"paid")),["CAPTURED"]);
 assert.deepEqual(states.filter(s=>matchesPayment(s,"unpaid")),["PENDING","FAILED"]);
 assert.equal(states.filter(s=>matchesPayment(s,"all")).length,states.length);
 assert.equal(paymentLabel("AUTHORIZED"),"Processing");
 assert.equal(paymentFilter("bogus"),"all");
});
test("history includes all terminal outcomes but never mixes cancellations with failures",()=>{
 assert.deepEqual(historyStatuses(historyFilter("cancelled")),["CANCELLED"]);
 assert.deepEqual(historyStatuses(historyFilter("delivered")),["DELIVERED"]);
 assert.deepEqual(historyStatuses(historyFilter("bogus")),["DELIVERED","CANCELLED","FAILED"]);
});
test("collapsed order cards identify each meal and highlight its payment or outcome",()=>{
 const props={paymentStatus:"CAPTURED",status:"CONFIRMED",meal:"Dalma ×1",date:"2027-01-02T06:30:00Z",amount:"₹85",kitchen:"Demo",plan:false,history:false};
 const active=renderToStaticMarkup(<OrderSummary {...props}/>);
 assert.match(active,/Paid/);assert.match(active,/data-tone="green"/);assert.match(active,/Dalma/);
 const past=renderToStaticMarkup(<OrderSummary {...props} history status="CANCELLED"/>);
 assert.match(past,/Cancelled/);assert.match(past,/data-tone="red"/);assert.doesNotMatch(past,/Paid/);
 assert.equal(repeatMealLink("k","Roti & dal"),"/customer/kitchens/k?mode=once&q=Roti%20%26%20dal#kitchen-menu");
});
