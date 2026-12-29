import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const source=(path:string)=>readFileSync(path,"utf8");

test("all floating Orders shortcuts open the active order popup with role-specific links",()=>{
 const shortcut=source("components/customer-orders-shortcut.tsx");
 assert.match(shortcut,/ordersUrl="\/customer\/orders#order-history"/);
 assert.match(shortcut,/MOTHER:"\/mother\/dashboard#incoming-orders"/);
 assert.match(shortcut,/DELIVERY_AGENT:"\/delivery\/dashboard#delivery-jobs"/);
 assert.match(shortcut,/<NotificationCenter ordersOnly initialView="active" fallbackOrdersHref=/);
 const panel=source("components/notification-center.tsx");
 assert.match(panel,/ordersOnly\?"customer-orders-shortcut"/);
 assert.match(panel,/<WorkspaceOrdersLink href=\{fallbackOrdersHref\}/);
 assert.match(shortcut,/<WorkspaceOrdersShortcut role="CUSTOMER"\/>/);
 const dock=source("components/app-bottom-navigation.tsx");
 assert.doesNotMatch(dock,/WorkspaceOrdersShortcut/);
 const shared=source("components/account-navigation.tsx");
 assert.match(shared,/<WorkspaceOrdersShortcut role=\{role\}\/>/);
 assert.match(shared,/href="\/account\/workspaces"/);
 assert.match(shared,/href="\/admin\/orders"/);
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
 const link=source("components/notification-active-work.tsx");
 assert.match(link,/window\.location\.pathname!==path/);
 assert.match(link,/if\(!target\)return;[\s\S]*?event\.preventDefault\(\)/);
 assert.match(link,/window\.history\.replaceState/);
 assert.match(shortcut,/target\.focus\(\{preventScroll:true\}\)/);
 assert.match(shortcut,/target\.scrollIntoView/);
 assert.match(shortcut,/prefers-reduced-motion/);
 assert.match(shortcut,/if\(!ready\)return;[\s\S]*?window\.location\.hash[\s\S]*?if\(target\)revealOrderSection\(target\)/);
 const css=source("app/customer-home-responsive.css");
 assert.match(css,/:is\(#incoming-orders,#delivery-jobs\) \{scroll-margin-top:90px;\}/);
});
