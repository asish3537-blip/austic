import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {androidDownload,androidVersion,webVersion} from "../lib/android-download";

test("homepage, installer and download prompt reference the same published Android release",()=>{
 assert.equal(androidVersion,"2.1.3");assert.equal(webVersion,"2.1.3");
 assert.ok(existsSync("public"+androidDownload),"The published package must exist");
 const home=readFileSync("components/editorial-home.tsx","utf8");
 assert.match(home,/href=\{androidDownload\} download/);
 assert.match(home,/\{androidVersion\} · <UiText text="Web release"\/> \{webVersion\}/);
 assert.doesNotMatch(home,/Paustik-2\.0\.5-Android\.apk/);
 for(const path of ["components/android-apk-download.tsx","components/app-download-prompt.tsx"]){
  assert.match(readFileSync(path,"utf8"),/href=\{androidDownload\} download/);
 }
});
