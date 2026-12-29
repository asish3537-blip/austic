import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const css=readFileSync("app/customer-home-responsive.css","utf8");
const picker=readFileSync("components/saved-delivery-address.tsx","utf8");
const screen=readFileSync("components/customer-checkout-screen.tsx","utf8");
const review=readFileSync("components/checkout-review.tsx","utf8");

test("checkout card constrains its inner grid independently of the saved address length",()=>{
  assert.match(css,/\.paustik-checkout-page \.paustik-checkout-details \{\s*grid-template-columns:minmax\(0,1fr\);max-width:100%;box-sizing:border-box/);
  assert.match(css,/\.checkout-address-picker select \{\s*display:block;width:100%;min-width:0;max-width:100%;min-height:44px;box-sizing:border-box/);
  assert.match(css,/\.paustik-checkout-page \.paustik-checkout-details :is\(p,small,a,\.plain-button\) \{[^}]*white-space:normal;overflow-wrap:anywhere/);
});
test("checkout CTA fits its card and can wrap longer translations",()=>{
  assert.match(css,/\.paustik-checkout-details > \.paustik-order-action \{[^}]*width:100%;max-width:100%;min-width:0;min-height:44px;[^}]*white-space:normal;overflow-wrap:anywhere/);
  assert.match(css,/@media\(max-width:860px\) \{\s*html body \.paustik-checkout-layout \{grid-template-columns:minmax\(0,1fr\)/);
});
test("the full selected address is readable in product and meal checkout without changing address selection",()=>{
  assert.match(screen,/<SavedDeliveryAddressPicker value=\{productAddress\} onChange=\{setProductAddress\} showAddressSummary\/>/);
  assert.match(review,/<SavedDeliveryAddressPicker value=\{review.quote\?.addressId\?\?review.addressId\} onChange=\{id=>\{review.setAddressId\(id\);review.retry\(\);\}\} showAddressSummary=\{compact\} allowPinCorrection onPinBusy=\{review.setSavingEmails\}\/>/);
  assert.match(picker,/showAddressSummary&&selectedAddress&&<small className="checkout-address-summary">\{addressName\(selectedAddress\)\}/);
  assert.match(picker,/selectedAddress&&!selectedAddress.pinned/);
});
