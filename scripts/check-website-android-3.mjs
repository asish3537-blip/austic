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
const baseline=resolve(root,"public/downloads/Paustik-2.1.7-Android.apk");
const apk=resolve(root,"android/app/build/outputs/apk/website/app-website.apk");
const id="in.paustik.mobile.website";
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const digest=hash(readFileSync(apk));
// Candidate must be signed by the existing official website certificate.
const apksigner=process.env.PAUSTIK_APKSIGNER||"apksigner";
const expectedSigner="09fb211f0eb826de1ee42f7bc41b1d742bc67ef9b383e55df68aace9759ff1a3";
for(const file of [baseline,apk]){
  const verified=execFileSync(apksigner,["verify","--print-certs",file],{encoding:"utf8",timeout:120000});
  const certs=[...verified.matchAll(/^Signer #\d+ certificate SHA-256 digest: ([a-f0-9]+)$/gmi)].map(m=>m[1].toLowerCase());
  assert.deepEqual(certs,[expectedSigner],"APK must have the original official website signer");
}
console.log("Verified official signer and candidate checksum",digest);

assert.equal(hash(readFileSync(baseline)),"7b0496fbd15a8380168a8cbc13d9b690407f836a7809aab8c9b18590f7bfa597");
if (process.argv[2]==="--published") {
  const result=await fetch("https://paustik.in/downloads/Paustik-3.0.0-Android.apk",{redirect:"error"});
  assert.equal(result.status,200);
  assert.equal(hash(new Uint8Array(await result.arrayBuffer())),digest);
  console.log("Published APK matches the signed local file",digest);
} else {
  const [fresh,upgrade,...extra]=process.argv.slice(2);
  assert.ok(fresh&&upgrade&&!extra.length,"Supply exactly two clean website emulators; no PhonePe build");
  assert.notEqual(fresh,upgrade,"Supply two different clean emulator serials");
  const adb=process.env.PAUSTIK_ADB||"adb";
  const run=(serial,...args)=>execFileSync(adb,["-s",serial,...args],{encoding:"utf8",timeout:120000}).trim();
  const inspect=serial=>run(serial,"shell","dumpsys","package",id);
  for (const serial of [fresh,upgrade]) {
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
  const first=await install(upgrade,baseline,31);
  assert.equal(await install(upgrade,apk,32,true),first);
  console.log("Installation/upgrade and launcher passed; physical-device fullscreen and feature QA still required",digest);
}
