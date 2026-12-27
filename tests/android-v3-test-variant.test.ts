import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
test("test APK is side-by-side only and does not claim official deep links",()=>{
 const g=readFileSync("android/app/build.gradle","utf8");
 assert.match(g,/website \{[\s\S]*?applicationIdSuffix '\.website'/);
 assert.match(g,/v3test \{[\s\S]*?applicationIdSuffix '\.v3test'[\s\S]*?versionNameSuffix '-test'[\s\S]*?signingConfig signingConfigs\.debug/);
 assert.match(g,/versionCode 32/);
 const x=readFileSync("android/app/src/v3test/AndroidManifest.xml","utf8");
 assert.match(x,/com\.google\.androidbrowserhelper\.trusted\.LauncherActivity/);
 assert.match(x,/https:\/\/paustik\.in\/app/);
 assert.doesNotMatch(x,/android:autoVerify|android\.intent\.action\.VIEW/);
});
