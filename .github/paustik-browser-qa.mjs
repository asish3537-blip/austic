import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {chromium} from "playwright";
const base="http://127.0.0.1:4173";
const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
try {
  for(const [name,viewport] of [["desktop",{width:1440,height:900}],["mobile",{width:390,height:844}]]){
    const ctx=await browser.newContext({viewport,acceptDownloads:true});
    await ctx.route("**/*",route=>{const u=new URL(route.request().url());return u.origin===base||["data:","blob:"].includes(u.protocol)?route.continue():route.abort();});
    const page=await ctx.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    const login=await page.goto(base+"/sign-in",{waitUntil:"domcontentloaded",timeout:120000});
    assert.equal(login.status(),200);
    await page.locator("#password-login-email").waitFor({state:"attached"});
    assert.equal(await page.locator("#password-login-password").count(),1);
    assert.ok(await page.locator("button").count()>0);
    await page.screenshot({path:"qa-results/sign-in-"+name+".png",fullPage:true});
    const install=await page.goto(base+"/install",{waitUntil:"domcontentloaded",timeout:120000});
    assert.equal(install.status(),200);
    await page.locator('a[href="/downloads/Paustik-3.0.0-Test-32.apk"]').waitFor({state:"visible"});
    assert.equal(await page.locator('a[href="/downloads/Paustik-2.1.6-Android.apk"]').count(),1);
    const txt=await page.locator("#android-test-download").innerText();
    assert.match(txt,/3\.0\.0/);
    assert.match(txt,/Testing only/);
    await page.screenshot({path:"qa-results/install-"+name+".png",fullPage:true});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),"install screen horizontal overflow");
    assert.deepEqual(errors,[],"browser page errors");
    console.log(name+": sign-in and install UI passed");
    if(name==="mobile"){
      const a=await ctx.request.get(base+"/downloads/Paustik-3.0.0-Test-32.apk");
      assert.equal(a.status(),200);
      const bytes=await a.body();
      assert.equal(bytes.length,7621247);
      assert.equal(createHash("sha256").update(bytes).digest("hex"),"340fabd34d2b4cef621174191b40f4058bbe8b1375ac0db1dd9329593b098132");
      const official=await ctx.request.get(base+"/downloads/Paustik-2.1.6-Android.apk");
      assert.equal(official.status(),200);
      assert.equal(createHash("sha256").update(await official.body()).digest("hex"),"de1e06320c4245a2f7041643424c9a538f5ab89032234a53598ec90f248e5f73");
      console.log("Both local Android downloads are byte-for-byte verified.");
    }
    await ctx.close();
  }
} finally {await browser.close();}
