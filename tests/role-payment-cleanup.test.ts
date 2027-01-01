import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=(path:string)=>readFileSync(path,"utf8");

test("admin verification is read-only and old test navigation stays out of operations",()=>{
 const report=read("app/(protected)/admin/test-evidence/page.tsx");
 assert.match(report,/requireRole\("ADMIN"\)/);
 assert.match(report,/Sandbox evidence/);
 assert.match(report,/await liveFinanceVerification\(\)/);
 const verification=read("lib/live-finance-verification.ts");
 assert.doesNotMatch(verification,/\$executeRaw|\.(create|update|delete)(Many)?\(/);
 assert.doesNotMatch(report,/fetch\(|test-evidence.json|view=test|<form/);
 for(const file of ["components/admin-console-nav.tsx","components/admin-overview-panels.tsx","app/(protected)/admin/orders/page.tsx","app/(protected)/admin/earnings/page.tsx"]){
  assert.doesNotMatch(read(file),/demo-marketplace|app-preview|PilotOrderSeed|Test lifecycle examples/);
 }
});
test("production role menus omit practice payments and retain checkout, history and partner payouts",()=>{
 const controls=read("components/workspace-controls.tsx");
 assert.doesNotMatch(controls,/app-demo/);
 const wallet=read("components/pilot-customer-wallet.tsx");
 assert.doesNotMatch(wallet,/Add test money|new window.Razorpay/);
 assert.match(wallet,/Wallet activity/);
 const income=read("components/partner-income-panel.tsx");
 assert.doesNotMatch(income,/PayPractice/);
 assert.match(income,/PayoutDestinations/);
 const checkout=read("components/customer-checkout-screen.tsx");
 assert.match(checkout,/selectedLines.length>1\?<GroupedCheckout/);
 assert.match(checkout,/<CheckoutLine /);
});
