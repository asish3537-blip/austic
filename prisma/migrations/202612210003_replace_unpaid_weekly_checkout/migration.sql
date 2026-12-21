ALTER TABLE "paustik_marketplace"."weekly_payments"
  ADD COLUMN "manual_capture" BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN "capture_payment_id" TEXT,
  ADD COLUMN "superseded_at" TIMESTAMPTZ(6);
DROP INDEX "paustik_marketplace"."weekly_payments_subscription_id_key";
CREATE UNIQUE INDEX "weekly_payments_active_subscription_key" ON "paustik_marketplace"."weekly_payments" ("subscription_id") WHERE "superseded_at" IS NULL;
CREATE INDEX "weekly_payments_subscription_id_idx" ON "paustik_marketplace"."weekly_payments" ("subscription_id");
