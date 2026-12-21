import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";

test("shared glass stylesheet is the last shared layer and preserves state-specific rules",()=>{
 const css=readFileSync("app/paustik-shared-glass.css","utf8");
 const layout=readFileSync("app/layout.tsx","utf8");
 assert.ok(layout.indexOf('./paustik-shared-glass.css')>layout.indexOf('./workspace-system.css'));
 assert.match(css,/--pk-glass-surface: linear-gradient/);
 assert.match(css,/--pk-glass-alert: radial-gradient/);
 assert.match(css,/\.paustik-in-cart-action \{/);
 assert.match(css,/:not\(:disabled\):not\(\[aria-disabled="true"\]\)/);
 assert.match(css,/prefers-reduced-transparency:reduce/);
 assert.match(css,/\.notification-full \.notification-panel\.updates-panel/);
});
test("white action labels meet 4.5:1 contrast even over a white backing surface",()=>{
 function luminance(rgb:number[]){return rgb.map(x=>{const s=x/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0)}
 for(const [color,opacity] of [[[23,99,70],.94],[[18,77,56],.90],[[170,36,45],.94],[[136,28,43],.90],[[169,42,50],.93],[[117,27,44],.92]] as const){
  const composite=color.map(x=>x*opacity+255*(1-opacity));
  assert.ok((luminance([255,253,248])+.05)/(luminance(composite)+.05)>=4.5);
 }
});
