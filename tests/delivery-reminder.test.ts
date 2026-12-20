import test from "node:test";
import assert from "node:assert/strict";

test("scheduled rider reminders retry unread pushes without recreating the notification", async () => {
  const now = new Date("2026-12-20T11:40:00+05:30");
  const scheduledFor = new Date("2026-12-20T12:30:00+05:30");
  let reminder: { readAt: Date | null } | null = null;
  let ordersArePractice = false;
  let created = 0;
  let pushChecks = 0;
  const tx = {
    $queryRaw: async () => [],
    delivery: { findFirst: async () => ({ order: { scheduledFor, policySnapshot: { testRecord: ordersArePractice } } }) },
    notification: {
      findFirst: async () => reminder,
      create: async () => { reminder = { readAt: null }; created++; },
    },
  };
  const prisma = {
    delivery: { findMany: async () => [{ id: "delivery", agentId: "rider", orderId: "order", agent: { userId: "rider-user" } }] },
    $transaction: async (run: (transaction: typeof tx) => Promise<boolean>) => run(tx),
    webPushDevice: { findMany: async () => { pushChecks++; return []; } },
  };
  const env = { WEB_PUSH_PUBLIC_KEY: "a".repeat(87), WEB_PUSH_PRIVATE_KEY: "b".repeat(43) };
  const original = { WEB_PUSH_PUBLIC_KEY: process.env.WEB_PUSH_PUBLIC_KEY, WEB_PUSH_PRIVATE_KEY: process.env.WEB_PUSH_PRIVATE_KEY };
  Object.assign(globalThis, { paustikPrisma: prisma });
  Object.assign(process.env, env);
  try {
    const { remindRiders } = await import("../lib/advance-delivery");
    await remindRiders(now);
    await remindRiders(new Date(now.getTime() + 60_000));
    assert.equal(created, 1);
    assert.equal(pushChecks, 2);
    reminder = { readAt: now };
    await remindRiders(now);
    reminder = null;
    ordersArePractice = true;
    await remindRiders(now);
    assert.equal(created, 1);
    assert.equal(pushChecks, 2);
  } finally {
    for (const key of Object.keys(env) as (keyof typeof env)[]) {
      if (original[key] === undefined) delete process.env[key];
      else process.env[key] = original[key];
    }
    Reflect.deleteProperty(globalThis, "paustikPrisma");
  }
});
