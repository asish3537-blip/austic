import assert from "node:assert/strict";
import { test } from "node:test";
import { googleMapUrl, googlePinFromUrl } from "../lib/google-maps";
import { resolveGooglePin } from "../lib/resolve-google-pin";

const point = { latitude: 20.2644, longitude: 85.8641 };
const droppedPin = "https://www.google.co.in/maps/place/Dropped+pin/@20.1,85.1,12z/data=!3m1!4b1!4m2!3m1!1s0x0!3d20.2644!4d85.8641";

test("loads the recipient's pin rather than the map camera position", () => {
  assert.deepEqual(googlePinFromUrl(droppedPin), point);
  assert.deepEqual(googlePinFromUrl("Shared location\n(" + droppedPin + ")"), point);
  assert.deepEqual(googlePinFromUrl(googleMapUrl(point)!), point);
  assert.equal(googlePinFromUrl("https://www.google.com/maps/@20.1,85.1,12z"), null);
});

test("uses the explicit destination of a directions link", () => {
  assert.deepEqual(googlePinFromUrl("https://www.google.com/maps/dir/?api=1&origin=20.1,85.1&destination=20.2644,85.8641"), point);
  assert.equal(googlePinFromUrl("https://www.google.com/maps/dir/?api=1&origin=20.1,85.1"), null);
});

test("resolves modern and older Google Maps share links without fetching the full Maps page", async t => {
  const request = t.mock.method(globalThis, "fetch", async (input: URL) => {
    const location = input.hostname === "maps.app.goo.gl" ? "https://goo.gl/maps/PaustikFixture" : droppedPin;
    return new Response(null, { status: 302, headers: { location } });
  });
  assert.deepEqual(await resolveGooglePin("Dropping off here\nhttps://maps.app.goo.gl/PaustikFixture?g_st=aw"), point);
  assert.equal(request.mock.callCount(), 2);
});

test("returns no pin if a short link is unavailable or redirects outside Google Maps", async t => {
  const request = t.mock.method(globalThis, "fetch", async (input: URL) => {
    if (input.pathname === "/Unavailable") throw new Error("Unavailable");
    return new Response(null, { status: 302, headers: { location: "https://example.com/maps?q=20.2644,85.8641" } });
  });
  assert.equal(await resolveGooglePin("https://maps.app.goo.gl/Unavailable"), null);
  assert.equal(await resolveGooglePin("https://maps.app.goo.gl/External"), null);
  assert.equal(request.mock.callCount(), 2);
});
