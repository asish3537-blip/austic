import {test} from "node:test";import assert from "node:assert/strict";import {isNewNotification, recentNotificationOrders} from "../lib/notification-feed";
test("new feed contains only recent unread updates; older/read records remain for history",()=>{const now=Date.parse("2026-11-21T00:00:00Z");assert.equal(isNewNotification({createdAt:"2026-11-20T23:00:00Z",readAt:null},now),true);for(const item of [{createdAt:"2026-11-19T00:00:00Z",readAt:null},{createdAt:"2026-11-20T23:00:00Z",readAt:"2026-11-20T23:01:00Z"},{createdAt:"invalid",readAt:null},{createdAt:"2026-11-22T00:00:00Z",readAt:null}])assert.equal(isNewNotification(item,now),false);});

test("compact notifications show the newest update for each of the two most recent orders", () => {
  const updates = [
    { kind: "DELIVERY", entityId: "new", title: "On the way" },
    { kind: "PAYMENT", entityId: "new", title: "Paid" },
    { kind: "ORDER", entityId: "previous", title: "Accepted" },
    { kind: "ORDER", entityId: "oldest", title: "Delivered" },
  ];
  assert.deepEqual(recentNotificationOrders(updates).map(item => item.title), ["On the way", "Accepted"]);
});
