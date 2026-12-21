import "server-only";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/app/generated/prisma/client";

export type KitchenPerformance = { id: string; name: string; scheduled: number; delivered: number; cancelled: number };
export type RiderPerformance = {
  id: string; name: string; scheduled: number; delivered: number; onTime: number;
  timedDeliveries: number; parcels: number; parcelsDelivered: number;
};

function marketplaceOrders(since: Date, now: Date) {
  return Prisma.sql`FROM paustik_marketplace.orders o
    JOIN paustik_marketplace.users customer ON customer.id = o.customer_id
    WHERE o.scheduled_for BETWEEN ${since} AND ${now}
      AND o.order_number NOT LIKE 'TEST-LIFE-%'
      AND customer.email NOT ILIKE '%@paustik.invalid'`;
}

export async function loadKitchenPerformance(since: Date, now: Date) {
  return prisma.$queryRaw<KitchenPerformance[]>`
    WITH period_orders AS (SELECT o.kitchen_id, o.status ${marketplaceOrders(since, now)})
    SELECT k.id, k.name, count(*)::int AS scheduled,
      (count(*) FILTER (WHERE o.status = 'DELIVERED'))::int AS delivered,
      (count(*) FILTER (WHERE o.status IN ('CANCELLED', 'FAILED')))::int AS cancelled
    FROM period_orders o JOIN paustik_marketplace.kitchens k ON k.id = o.kitchen_id
    GROUP BY k.id, k.name ORDER BY scheduled DESC, k.name, k.id LIMIT 30
  `;
}

export async function loadRiderPerformance(since: Date, now: Date) {
  return prisma.$queryRaw<RiderPerformance[]>`
    WITH period_orders AS (SELECT o.id, o.scheduled_for ${marketplaceOrders(since, now)}),
    marketplace AS (
      SELECT d.agent_id, count(*)::int AS scheduled,
        (count(*) FILTER (WHERE d.status = 'DELIVERED'))::int AS delivered,
        (count(*) FILTER (WHERE d.status = 'DELIVERED' AND d.delivered_at IS NOT NULL))::int AS timed_deliveries,
        (count(*) FILTER (WHERE d.status = 'DELIVERED' AND d.delivered_at <= o.scheduled_for))::int AS on_time
      FROM period_orders o JOIN paustik_marketplace.deliveries d ON d.order_id = o.id
      WHERE d.agent_id IS NOT NULL GROUP BY d.agent_id
    ), asap AS (
      SELECT s.courier_id, count(*)::int AS parcels,
        (count(*) FILTER (WHERE s.status = 'DELIVERED'))::int AS parcels_delivered
      FROM paustik_marketplace.asap_shipments s
      JOIN paustik_marketplace.users sender ON sender.id = s.sender_id
      WHERE s.created_at BETWEEN ${since} AND ${now} AND s.courier_id IS NOT NULL
        AND sender.email NOT ILIKE '%@paustik.invalid'
      GROUP BY s.courier_id
    )
    SELECT a.id, u.name, coalesce(m.scheduled, 0) AS scheduled, coalesce(m.delivered, 0) AS delivered,
      coalesce(m.on_time, 0) AS "onTime", coalesce(m.timed_deliveries, 0) AS "timedDeliveries",
      coalesce(s.parcels, 0) AS parcels, coalesce(s.parcels_delivered, 0) AS "parcelsDelivered"
    FROM marketplace m FULL JOIN asap s ON m.agent_id = s.courier_id
    JOIN paustik_marketplace.delivery_agent_profiles a ON a.id = coalesce(m.agent_id, s.courier_id)
    JOIN paustik_marketplace.users u ON u.id = a.user_id
    WHERE u.email NOT ILIKE '%@paustik.invalid'
    ORDER BY (coalesce(m.scheduled, 0) + coalesce(s.parcels, 0)) DESC, u.name, a.id LIMIT 30
  `;
}
