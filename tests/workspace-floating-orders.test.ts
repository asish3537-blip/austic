import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const source=(path:string)=>readFileSync(path,"utf8");

test("all floating Orders shortcuts share a real role-specific navigation link",()=>{
 const shortcut=source("components/customer-orders-shortcut.tsx");
 assert.match(shortcut,/ordersUrl="\/customer\/orders#order-history"/);
 assert.match(shortcut,/MOTHER:"\/mother\/dashboard#incoming-orders"/);
 assert.match(shortcut,/DELIVERY_AGENT:"\/delivery\/dashboard#delivery-jobs"/);
 assert.match(shortcut,/className="customer-orders-shortcut" href=\{href\}/);
 assert.match(shortcut,/<WorkspaceOrdersShortcut role="CUSTOMER"\/>/);
 const dock=source("components/app-bottom-navigation.tsx");
 assert.match(dock,/role !== "CUSTOMER" && <WorkspaceOrdersShortcut role=\{role\}\/>/);
 assert.doesNotMatch(dock,/paustik-open-active-orders/);
});

test("partner targets are focusable and present even for empty order lists",()=>{
 const mother=source("components/mother-workspace.tsx");
 assert.match(mother,/<h2 id="incoming-orders" tabIndex=\{-1\}>/);
 assert.match(mother,/usePartnerOrdersAnchor\("MOTHER",!loading&&!!workspace\)/);
 const delivery=source("components/delivery-workspace.tsx");
 assert.match(delivery,/id="delivery-jobs" tabIndex=\{-1\}/);
 assert.match(delivery,/usePartnerOrdersAnchor\("DELIVERY_AGENT",!loading\)/);
});

test("same-page repeated taps focus and scroll, and cross-page loading keeps the hash",()=>{
 const shortcut=source("components/customer-orders-shortcut.tsx");
 assert.match(shortcut,/if\(path!==pathname\)return/);
 assert.match(shortcut,/if\(!target\)return;[\s\S]*?event\.preventDefault\(\)/);
 assert.match(shortcut,/window\.history\.replaceState/);
 assert.match(shortcut,/target\.focus\(\{preventScroll:true\}\)/);
 assert.match(shortcut,/target\.scrollIntoView/);
 assert.match(shortcut,/prefers-reduced-motion/);
 assert.match(shortcut,/if\(!ready\)return;[\s\S]*?window\.location\.hash[\s\S]*?if\(target\)revealOrderSection\(target\)/);
 const css=source("app/customer-home-responsive.css");
 assert.match(css,/:is\(#incoming-orders,#delivery-jobs\) \{scroll-margin-top:90px;\}/);
});
