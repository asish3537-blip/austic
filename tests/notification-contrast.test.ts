import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";

function luminance(rgb:number[]) {
  return rgb.reduce((sum,v,i)=>{
    const s=v/255;
    return sum+(s<=.04045?s/12.92:((s+.055)/1.055)**2.4)*[.2126,.7152,.0722][i];
  },0);
}
function contrast(a:number[],b:number[]) {
  const l1=luminance(a),l2=luminance(b);
  return (Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05);
}
test("notification variants assign text and selected tab colors against distinct surfaces",()=>{
  const css=readFileSync("app/notification-contrast.css","utf8");
  const layout=readFileSync("app/layout.tsx","utf8");
  assert.ok(layout.indexOf("./notification-contrast.css")>layout.indexOf("./paustik-shared-glass.css"));
  assert.match(css,/\.notification-center:not\(\.notification-full\)[\s\S]*?--updates-ink:#fffaf5/);
  assert.match(css,/\.notification-center\.notification-full > \.notification-panel\.updates-panel \{[\s\S]*?--updates-ink:#651e2d/);
  for(const selector of [".notification-entry-copy strong",".notification-entry-copy p",".notification-entry-copy time",".notification-details",".notification-panel-head strong",".notification-filter-label",".notification-feed-footer a"])assert.ok(css.includes(selector));
  assert.match(css,/color:var\(--updates-selected-ink\) !important/);
});
test("normal-sized text exceeds 4.5:1 on red glass and the light mist palette",()=>{
  const white=[255,250,245],softWhite=[255,240,233],wine=[101,30,45],brown=[84,59,53];
  const onWhite=(rgb:number[],opacity:number)=>rgb.map(v=>v*opacity+255*(1-opacity));
  for(const red of [[171,48,56],onWhite([156,36,48],.995),onWhite([111,25,43],.995)]) {
    assert.ok(contrast(white,red)>4.5);
    assert.ok(contrast(softWhite,red)>4.5);
  }
  for(const mist of [[168,226,211],[161,220,204],[250,202,179],[247,217,183],[255,249,236]]) {
    assert.ok(contrast(wine,mist)>4.5);
    assert.ok(contrast(brown,mist)>4.5);
  }
  assert.ok(contrast([129,35,54],[255,244,229])>4.5);
});
