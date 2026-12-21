import {test} from "node:test";import assert from "node:assert/strict";import {recentNotificationOrders} from "../lib/notification-feed";

test("compact notifications show the newest update for each of the two most recent orders", () => {
  const updates = [
    { kind: "DELIVERY", entityId: "new", title: "On the way" },
    { kind: "PAYMENT", entityId: "new", title: "Paid" },
    { kind: "ORDER", entityId: "previous", title: "Accepted" },
    { kind: "ORDER", entityId: "oldest", title: "Delivered" },
  ];
  assert.deepEqual(recentNotificationOrders(updates).map(item => item.title), ["On the way", "Accepted"]);
});
