import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
test("kitchen date groups have red count badges without stacked white cards",()=>{
 const css=readFileSync("app/kitchen-order-glass.css","utf8");
 const layout=readFileSync("app/layout.tsx","utf8");
 const workspace=readFileSync("components/mother-workspace.tsx","utf8");
 assert.ok(layout.indexOf("./kitchen-order-glass.css")>layout.indexOf("./paustik-shared-glass.css"));
 assert.match(css,/\.mother-orders-panel \{[\s\S]*?background:transparent !important/);
 assert.match(css,/\.kitchen-order-day > summary \.customer-count \{[\s\S]*?background:var\(--pk-glass-red\) !important/);
 assert.match(css,/\.kitchen-order-day\[open\]/);
 assert.match(workspace,/name="kitchen-order-day"/);
 assert.match(workspace,/orders\.length===1\?"1 order":"\{count\} orders"/);
 assert.match(workspace,/UiDate value=\{date\+"T12:00:00\+05:30"\} dateOnly/);
 assert.match(workspace,/demandTotal\(demandByDate.get\(date\)!\)/);
});
test("order-update tracking retains the real timeline and photo status with dark readable copy",()=>{
 const css=readFileSync("app/kitchen-order-glass.css","utf8");
 assert.match(css,/\.order-update-card \.order-update-tracking :is\(\.milestones-panel,\.order-tracking,\.order-next-actions\)/);
 assert.match(css,/\.timeline-photo > span:not\(\.photo-status-badge\)/);
 assert.match(css,/\.timeline-photo-note/);
 assert.match(css,/color:#472e29 !important/);
 assert.match(css,/background:linear-gradient\(145deg,#f5e2d7,#edcfc1\) !important/);
 assert.match(css,/data-state=current/);
 assert.match(css,/prefers-reduced-transparency:reduce/);
});
