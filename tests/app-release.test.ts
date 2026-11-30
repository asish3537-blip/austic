import assert from "node:assert/strict";
import test from "node:test";
import { appBuild, checkForAppUpdate } from "../lib/app-release";

test("checks the latest deployment without cache and handles unconfirmed updates", async (t) => {
  const signal = new AbortController().signal;
  const fetchMock = t.mock.method(globalThis, "fetch", async () => Response.json({ build: appBuild }));
  assert.equal(await checkForAppUpdate(signal), false);
  assert.deepEqual(fetchMock.mock.calls[0].arguments, ["/api/app-version", { cache: "no-store", signal }]);
  fetchMock.mock.mockImplementation(async () => Response.json({ build: appBuild + "-next" }));
  assert.equal(await checkForAppUpdate(signal), true);
  fetchMock.mock.mockImplementation(async () => Response.json({}));
  await assert.rejects(checkForAppUpdate(signal));
  fetchMock.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  await assert.rejects(checkForAppUpdate(signal));
});
