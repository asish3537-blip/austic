CREATE TABLE "paustik_marketplace"."order_source_refunds" (
  "payment_id" UUID PRIMARY KEY REFERENCES "paustik_marketplace"."payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "provider_order_ref" TEXT NOT NULL,
  "provider_payment_id" TEXT NOT NULL,
  "captured_paise" INTEGER NOT NULL,
  "amount_paise" INTEGER NOT NULL CHECK ("amount_paise" > 0 AND "amount_paise" <= "captured_paise"),
  "provider_refund_id" TEXT UNIQUE,
  "status" TEXT NOT NULL DEFAULT 'PENDING' CHECK ("status" IN ('PENDING', 'PROCESSED', 'FAILED')),
  "next_check_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "order_source_refunds_status_next_check_at_idx"
  ON "paustik_marketplace"."order_source_refunds" ("status", "next_check_at");
