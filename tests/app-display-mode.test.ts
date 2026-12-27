import test from "node:test";
import assert from "node:assert/strict";
import {isPaustikAndroidReferrer} from "../lib/app-display-mode";
test("recognizes only Paustik app referrers for install reminder UX",()=>{
 for(const id of ["in.paustik.mobile.website","in.paustik.mobile.debug","in.paustik.mobile.web"])assert.equal(isPaustikAndroidReferrer("android-app://"+id+"/"),true);
 for(const ref of ["","https://paustik.in/","android-app://in.paustik.mobile.website.evil/","android-app://in.paustik.mobile.website@evil/","android-app://evil@in.paustik.mobile.website/","android-app://in.paustik.mobile.website:99/"])assert.equal(isPaustikAndroidReferrer(ref),false);
});
