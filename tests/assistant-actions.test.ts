import assert from "node:assert/strict";
import test from "node:test";
import { assistantAction, isInternalHelpLink } from "../lib/assistant-actions";

test("download guidance opens the in-app install page", () => {
  for (const question of ["How do I download Paustik?", "Paustik डाउनलोड", "Paustik ଡାଉନଲୋଡ୍"]) {
    assert.equal(assistantAction(question, "GUEST", "en")?.links[0].href, "/install");
  }
});

test("courier application and profile help use role-appropriate links", () => {
  assert.equal(assistantAction("Create a delivery account", "GUEST", "en")?.links[0].href, "/join/delivery");
  assert.ok(assistantAction("Update GPS", "DELIVERY_AGENT", "en")?.links.some(link => link.href.endsWith("#delivery-preferences")));
  assert.equal(assistantAction("Update my delivery location", "CUSTOMER", "en")?.links[0].href, "/account/settings#delivery-address");
});

test("fee and diet prompts link to the real customer flow", () => {
  assert.match(assistantAction("What fees will I pay?", "CUSTOMER", "en")?.reply ?? "", /View bill & coupons/);
  assert.match(assistantAction("Show non-vegetarian meals", "CUSTOMER", "en")?.links[0].href ?? "", /diet=non-vegetarian/);
  assert.match(assistantAction("Show vegetarian meals", "CUSTOMER", "en")?.links[0].href ?? "", /diet=vegetarian/);
});

test("chat actions reject external and protocol-relative URLs", () => {
  assert.equal(isInternalHelpLink("/customer/dashboard?diet=vegetarian#customer-discover"), true);
  assert.equal(isInternalHelpLink("https://example.com/download"), false);
  assert.equal(isInternalHelpLink("//example.com/download"), false);
});

test("named homemade products open the filtered catalog directly", () => {
  assert.equal(assistantAction("Show homemade sattu", "CUSTOMER", "en")?.links[0].href, "/customer/marketplace?product=sattu#product-catalog");
});

