CREATE TABLE "paustik_marketplace"."weekly_payments" (
  "id" UUID NOT NULL,
  "subscription_id" UUID NOT NULL,
  "provider_order_ref" TEXT NOT NULL,
  "provider_payment_id" TEXT,
  "amount_paise" INTEGER NOT NULL CHECK ("amount_paise" > 0),
  "captured_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "weekly_payments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "weekly_payments_subscription_id_fkey" FOREIGN KEY ("subscription_id")
    REFERENCES "paustik_marketplace"."subscriptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "weekly_payments_subscription_id_key" ON "paustik_marketplace"."weekly_payments"("subscription_id");
CREATE UNIQUE INDEX "weekly_payments_provider_order_ref_key" ON "paustik_marketplace"."weekly_payments"("provider_order_ref");
CREATE UNIQUE INDEX "weekly_payments_provider_payment_id_key" ON "paustik_marketplace"."weekly_payments"("provider_payment_id");
ALTER TABLE "paustik_marketplace"."payments" ADD COLUMN "weekly_payment_id" UUID;
ALTER TABLE "paustik_marketplace"."payments" ADD CONSTRAINT "payments_weekly_payment_id_fkey"
  FOREIGN KEY ("weekly_payment_id") REFERENCES "paustik_marketplace"."weekly_payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "payments_weekly_payment_id_idx" ON "paustik_marketplace"."payments"("weekly_payment_id");
