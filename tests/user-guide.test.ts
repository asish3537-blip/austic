import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {needsWebsiteLogin} from "../lib/account-entry";
import content from "../lib/user-guide-content.json";
import screens from "../lib/user-guide-screens.json";
test("guide provides three roles and both languages without fee details",()=>{
 assert.deepEqual(content.map(g=>g.key),["mother","rider","customer"]);
 for(const group of content){
  assert.ok(group.steps.length>=8);
  for(const step of group.steps)for(const l of ["en","or"] as const){
   assert.ok(step[l].title.length>0&&step[l].body.length>10);
   assert.doesNotMatch(step[l].body,/₹|platform fee|delivery fee|commission/i);
  }
 }
 assert.equal(needsWebsiteLogin("/user-guide"),false);
});
test("guide accessible from profile and switch role",()=>{
 for(const file of ["components/account-menu.tsx","components/workspace-manager.tsx"]) assert.match(readFileSync(file,"utf8"),/href="\/user-guide"/);
 for(const screen of screens) assert.ok(existsSync("public/user-guide/"+screen+".png"));
 for(const group of content) for(const lang of ["en","or"] as const) assert.ok(existsSync("public"+group.pdfs[lang]));
 assert.ok(!existsSync("public/user-guide/Paustik_User_Guide_hi.pdf"));
});
