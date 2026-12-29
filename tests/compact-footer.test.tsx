import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
import {WorkspaceDock} from "../components/app-bottom-navigation";
import {translated} from "../lib/ui-translations";

test("footer menu starts closed with a distinct accessible expander and keeps its destinations",()=>{
 const html=renderToStaticMarkup(<WorkspaceDock className="glass-dock" label="Test navigation" count={2}>{()=>[<a key="one" href="/one">One</a>,<a key="two" href="/two">Two</a>]}</WorkspaceDock>);
 assert.match(html,/data-expanded="false"/);
 assert.match(html,/class="workspace-dock-grid"[^>]*hidden=""/);
 assert.match(html,/aria-expanded="false"/);
 assert.match(html,/aria-label="Show footer menu"/);
 assert.match(html,/href="\/one"/);
 assert.match(html,/href="\/two"/);
 const id=html.match(/class="workspace-dock-grid" id="([^"]+)"/)?.[1];
 assert.ok(id&&html.includes('aria-controls="'+id+'"'));
 for(const language of ["or","hi"] as const){
  assert.notEqual(translated("Show footer menu",language),"Show footer menu");
  assert.notEqual(translated("Hide footer menu",language),"Hide footer menu");
 }
});
test("all roles use the measured dock with existing route and active state logic",()=>{
 const s=readFileSync("components/app-bottom-navigation.tsx","utf8");
 assert.match(s,/ResizeObserver\(measure\)/);
 assert.match(s,/customerBottomNavigationIndex\(path,mode\)/);
 assert.match(s,/activeNavigationIndex\(role,path/);
 assert.match(s,/onClick=\{close\}/);
 assert.match(s,/event.key==="Escape"&&expanded/);
 assert.match(s,/trigger.current\?\.focus\(\)/);
 const css=readFileSync("app/compact-footer.css","utf8");
 assert.match(css,/workspace-dock-grid\[hidden\] \{display:none!important;\}/);
 assert.match(css,/min-height:44px!important/);
 assert.match(css,/grid-template-columns:minmax\(0,1fr\) 44px minmax\(0,1fr\)/);
 assert.match(s,/createPortal\(toggle,slot\)/);
 assert.match(s,/WorkspaceDockTriggerSlot/);
 assert.match(css,/workspace-dock-slot:empty \{display:none;\}/);
 assert.match(css,/\.utility-scroll>\.go-to-top \{transform:none!important;/);
 assert.match(css,/body:has\(\.cart-dock,\.checkout-sticky\).*display:none!important/);
});
