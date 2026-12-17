import test from "node:test";
import assert from "node:assert/strict";
import {NextRequest} from "next/server";
import {proxy} from "../proxy";

test("PhonePe entry sets a host-only distribution marker and blocks APK files",()=>{
  const response=proxy(new NextRequest("https://paustik.in/app?store=phonepe"));
  const marker=response.cookies.get("__Host-paustik-store");
  assert.ok(marker?.secure && marker.httpOnly && marker.path==="/" && !marker.domain);
  assert.equal(marker.value,"phonepe");
  const target="https://paustik.in/downloads/Paustik-2.0.5-Android.apk";
  assert.equal(proxy(new NextRequest(target,{headers:{cookie:"__Host-paustik-store=phonepe"}})).status,404);
  assert.equal(proxy(new NextRequest(target)).status,200);
  assert.equal(proxy(new NextRequest("https://paustik.in/app")).cookies.has("__Host-paustik-store"),false);
});
