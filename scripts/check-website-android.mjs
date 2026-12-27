// Run after build-android-native.ps1 -Mode website on the signing PC.
// Only empty emulators are accepted. No uninstall, data clear or production write.
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";
import {setTimeout as wait} from "node:timers/promises";

const root=fileURLToPath(new URL("../",import.meta.url));
const baseline=resolve(root,"public/downloads/Paustik-2.1.6-Android.apk");
const apk=resolve(root,"android/app/build/outputs/apk/website/app-website.apk");
const id="in.paustik.mobile.website";
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const digest=hash(readFileSync(apk));
assert.equal(hash(readFileSync(baseline)),"de1e06320c4245a2f7041643424c9a538f5ab89032234a53598ec90f248e5f73");
if (process.argv[2]==="--published") {
  const result=await fetch("https://paustik.in/downloads/Paustik-3.0.0-Android.apk",{redirect:"error"});
  assert.equal(result.status,200);
  assert.equal(hash(new Uint8Array(await result.arrayBuffer())),digest);
  console.log("Published APK matches the signed local file",digest);
} else {
  const [fresh,upgrade,storeEmulator,storeBaseline]=process.argv.slice(2);
  assert.equal(Boolean(storeEmulator),Boolean(storeBaseline),"Provide both PhonePe emulator and original build 28 APK, or neither");
  assert.equal(new Set([fresh,upgrade,...(storeEmulator?[storeEmulator]:[])]).size,storeEmulator?3:2,"Use distinct clean emulators");
  assert.notEqual(fresh,upgrade,"Supply two different clean emulator serials");
  const adb=process.env.PAUSTIK_ADB||"adb";
  const run=(serial,...args)=>execFileSync(adb,["-s",serial,...args],{encoding:"utf8",timeout:120000}).trim();
  const inspect=serial=>run(serial,"shell","dumpsys","package",id);
  for (const serial of [fresh,upgrade,...(storeEmulator?[storeEmulator]:[])]) {
    assert.match(serial,/^emulator-\d+$/);
    assert.equal(run(serial,"shell","getprop","ro.kernel.qemu"),"1");
    assert.equal(run(serial,"shell","getprop","sys.boot_completed"),"1");
    assert.ok(!run(serial,"shell","pm","list","packages","-u",id).split(/\r?\n/).includes("package:"+id),"Use an empty emulator");
  }
  async function install(serial,file,version,replace=false) {
    assert.match(run(serial,"install",...(replace?["-r"]:[]),file),/Success/);
    const details=inspect(serial);
    assert.match(details,new RegExp("versionCode="+version+"\\b"));
    const first=details.match(/firstInstallTime=([^\r\n]+)/)?.[1];
    assert.ok(first);
    const launcher=run(serial,"shell","cmd","package","resolve-activity","--brief","-a","android.intent.action.MAIN","-c","android.intent.category.LAUNCHER","-p",id);
    if(version===32)assert.match(launcher,/com\.google\.androidbrowserhelper\.trusted\.LauncherActivity/);
    assert.match(run(serial,"shell","am","start","-W","-a","android.intent.action.MAIN","-c","android.intent.category.LAUNCHER","-p",id),/Status: ok/);
    await wait(3000);
    // TWA content runs in the trusted browser process. Do not assume a native-activity PID.
    // Manual device QA must confirm fullscreen, actual sign-in and browser capability flows.
    return first;
  }
  await install(fresh,apk,32);
  const first=await install(upgrade,baseline,30);
  assert.equal(await install(upgrade,apk,32,true),first);
  if(storeEmulator){
    const storeFirst=await install(storeEmulator,resolve(storeBaseline),28);
    assert.equal(await install(storeEmulator,apk,32,true),storeFirst);
  }else console.warn("PhonePe original build 28 upgrade not tested.");
  console.log("Installation/upgrade and launcher passed; physical-device fullscreen and feature QA still required",digest);
}
