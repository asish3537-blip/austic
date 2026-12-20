CREATE TABLE "paustik_marketplace"."growth_daily_events" (
  "day" DATE NOT NULL,
  "channel" TEXT NOT NULL,
  "event" TEXT NOT NULL,
  "total" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "growth_daily_events_pkey" PRIMARY KEY ("day", "channel", "event"),
  CONSTRAINT "growth_daily_events_total_nonnegative" CHECK ("total" >= 0)
);
