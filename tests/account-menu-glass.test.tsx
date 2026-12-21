import assert from "node:assert/strict";
import test from "node:test";
import {renderToStaticMarkup} from "react-dom/server";
import {readFileSync} from "node:fs";
import {SignOutButton} from "../components/sign-out-button";
test("account popovers use high-opacity glass with blur on the popup but not the fixed header ancestor",()=>{
 const css=readFileSync("app/account-menu-glass.css","utf8");
 const layout=readFileSync("app/layout.tsx","utf8");
 assert.ok(layout.indexOf("./account-menu-glass.css")>layout.indexOf("./paustik-shared-glass.css"));
 assert.match(css,/\.account-navigation-shell \{[\s\S]*?backdrop-filter:none/);
 assert.match(css,/rgba\(244,252,246,\.995\)/);
 assert.match(css,/rgba\(255,247,235,\.995\)/);
 assert.match(css,/backdrop-filter:blur\(32px\)/);
 assert.match(css,/prefers-reduced-transparency:reduce/);
});
test("sign-out has a distinct scoped red action and retains the existing button handler",()=>{
 const html=renderToStaticMarkup(<SignOutButton/>);
 const css=readFileSync("app/account-menu-glass.css","utf8");
 assert.match(html,/class="plain-button sign-out-action"/);
 assert.match(html,/type="button"/);
 assert.match(html,/Sign out/);
 assert.match(css,/\.account-popover > \.sign-out-action \{[\s\S]*?background:var\(--pk-glass-red\)/);
 assert.match(css,/\.sign-out-action:disabled/);
});
