ALTER TABLE "paustik_marketplace"."asap_shipments"
  ADD COLUMN "service_fee_paise" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "service_fee_order_id" TEXT,
  ADD COLUMN "service_fee_payment_id" TEXT,
  ADD COLUMN "service_fee_captured_at" TIMESTAMPTZ(6),
  ADD COLUMN "service_fee_processor_paise" INTEGER,
  ADD COLUMN "service_fee_refunded_at" TIMESTAMPTZ(6),
  ADD CONSTRAINT "asap_service_fee_nonnegative" CHECK ("service_fee_paise" >= 0);
CREATE UNIQUE INDEX "asap_shipments_service_fee_order_id_key" ON "paustik_marketplace"."asap_shipments" ("service_fee_order_id");
CREATE UNIQUE INDEX "asap_shipments_service_fee_payment_id_key" ON "paustik_marketplace"."asap_shipments" ("service_fee_payment_id");
