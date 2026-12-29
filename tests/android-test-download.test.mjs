import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {androidDownload,androidVersion,webVersion,androidBuild} from "../lib/android-download.ts";
test("official 3.0.0 download matches verified signed build; rollback installer retained",()=>{
 assert.equal(androidVersion,"3.0.0");assert.equal(webVersion,"3.0.0");assert.equal(androidBuild,32);
 assert.equal(androidDownload,"/downloads/Paustik-3.0.0-Android.apk");
 assert.equal(createHash("sha256").update(readFileSync("public"+androidDownload)).digest("hex"),"010c7eb984828245b7e055e23eb26d80b73b05172ab083ac2390671147d9bf83");
 assert.equal(createHash("sha256").update(readFileSync("public/downloads/Paustik-2.1.7-Android.apk")).digest("hex"),"7b0496fbd15a8380168a8cbc13d9b690407f836a7809aab8c9b18590f7bfa597");
 assert.equal(createHash("sha256").update(readFileSync("public/downloads/Paustik-2.1.6-Android.apk")).digest("hex"),"de1e06320c4245a2f7041643424c9a538f5ab89032234a53598ec90f248e5f73");
 assert.equal(existsSync("public/downloads/Paustik-3.0.0-Test-32.apk"),false);
});
test("home, install page and update prompt expose only the official release",()=>{
 for(const path of ["components/editorial-home.tsx","components/android-apk-download.tsx","components/app-download-prompt.tsx"]){
  const text=readFileSync(path,"utf8");
  assert.match(text,/href=\{androidDownload\} download/);
  assert.match(text,/Download official Android app/);
  assert.doesNotMatch(text,/androidTestDownload|android-test-download|Test APK/);
 }
 const config=JSON.parse(readFileSync("vercel.json","utf8"));
 const headers=config.headers.find(x=>x.source===androidDownload).headers;
 assert.ok(headers.some(x=>x.key==="Content-Type"&&x.value==="application/vnd.android.package-archive"));
 assert.ok(headers.some(x=>x.key==="Content-Disposition"&&x.value===`attachment; filename="${androidDownload.split("/").at(-1)}"`));
 assert.ok(!config.headers.some(x=>x.source.includes("Test-32.apk")));
});
