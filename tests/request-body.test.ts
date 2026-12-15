import assert from "node:assert/strict";
import test from "node:test";
import { readBoundedBody, RequestTooLarge } from "../lib/request-body";

test("preserves UTF-8 below the byte limit", async () => {
  const text = "ଖାଦ୍ୟ";
  const request = new Request("https://paustik.in/", { method: "POST", body: text });
  assert.equal(await readBoundedBody(request, Buffer.byteLength(text)), text);
});

test("enforces the actual body limit without a declared content length", async () => {
  const request = new Request("https://paustik.in/", { method: "POST", body: "12345" });
  await assert.rejects(readBoundedBody(request, 4), RequestTooLarge);
});
