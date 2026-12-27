import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {androidDownload,androidVersion,webVersion,androidTestDownload,androidTestVersion,androidTestBuild} from "../lib/android-download.ts";

test("the separate test installer is the exact verified build, not a production replacement",()=>{
  assert.equal(androidVersion,"2.1.6");
  assert.equal(webVersion,"3.0.0");
  assert.equal(androidDownload,"/downloads/Paustik-2.1.6-Android.apk");
  assert.equal(androidTestVersion,"3.0.0");
  assert.equal(androidTestBuild,32);
  assert.notEqual(androidTestDownload,androidDownload);
  assert.equal(createHash("sha256").update(readFileSync("public"+androidTestDownload)).digest("hex"),"340fabd34d2b4cef621174191b40f4058bbe8b1375ac0db1dd9329593b098132");
});
test("home and install page show clearly separate official and test download links",()=>{
  for(const path of ["components/editorial-home.tsx","components/android-apk-download.tsx"]){
    const text=readFileSync(path,"utf8");
    assert.match(text,/href=\{androidTestDownload\} download/);
    assert.match(text,/href=\{androidDownload\} download/);
    assert.match(text,/Testing only\. Installs separately; avoid real orders and payments\./);
    assert.match(text,/Download official Android app/);
  }
  const prompt=readFileSync("components/app-download-prompt.tsx","utf8");
  assert.match(prompt,/href=\{androidDownload\} download/);
  assert.match(prompt,/href="\/install#android-test-download"/);
  const headers=JSON.parse(readFileSync("vercel.json","utf8")).headers.find(x=>x.source===androidTestDownload).headers;
  assert.ok(headers.some(x=>x.key==="Content-Type"&&x.value==="application/vnd.android.package-archive"));
  assert.ok(headers.some(x=>x.key==="Content-Disposition"&&x.value.includes("attachment")));
});
