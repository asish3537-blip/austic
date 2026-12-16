-- Additive migration. Does not reclassify any existing wallet/earnings/payout record.
CREATE TABLE "paustik_marketplace"."positive_pay_topups" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "request_id" UUID NOT NULL,
  "amount_paise" INTEGER NOT NULL CHECK ("amount_paise" BETWEEN 100 AND 50000),
  "provider_order_id" TEXT,
  "provider_payment_id" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "captured_at" TIMESTAMPTZ(6),
  "refund_status" TEXT CHECK ("refund_status" IN ('PENDING','REFUNDED','FAILED')),
  "provider_refund_id" TEXT,
  CONSTRAINT "positive_pay_topups_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "positive_pay_topups_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "paustik_marketplace"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "positive_pay_topups_capture_check" CHECK (("captured_at" IS NULL AND "provider_payment_id" IS NULL) OR ("captured_at" IS NOT NULL AND "provider_payment_id" IS NOT NULL AND "provider_order_id" IS NOT NULL))
);
CREATE UNIQUE INDEX "positive_pay_topups_user_id_request_id_key" ON "paustik_marketplace"."positive_pay_topups"("user_id","request_id");
CREATE UNIQUE INDEX "positive_pay_topups_provider_order_id_key" ON "paustik_marketplace"."positive_pay_topups"("provider_order_id");
CREATE UNIQUE INDEX "positive_pay_topups_provider_payment_id_key" ON "paustik_marketplace"."positive_pay_topups"("provider_payment_id");
CREATE UNIQUE INDEX "positive_pay_topups_provider_refund_id_key" ON "paustik_marketplace"."positive_pay_topups"("provider_refund_id");
CREATE INDEX "positive_pay_topups_user_id_created_at_idx" ON "paustik_marketplace"."positive_pay_topups"("user_id","created_at");
CREATE TABLE "paustik_marketplace"."positive_pay_policy" (
 "id" TEXT NOT NULL PRIMARY KEY CHECK ("id" = 'test'),
 "mother_minimum_paise" INTEGER CHECK ("mother_minimum_paise" BETWEEN 1 AND 100000000),
 "rider_minimum_paise" INTEGER CHECK ("rider_minimum_paise" BETWEEN 1 AND 100000000),
 "points_per_rupee" INTEGER CHECK ("points_per_rupee" BETWEEN 0 AND 1000),
 "updated_at" TIMESTAMPTZ(6) NOT NULL
);
