ALTER TABLE "paustik_marketplace"."asap_shipments"
  ADD COLUMN "cash_at_dropoff" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "cash_received_at" TIMESTAMPTZ(6),
  ADD CONSTRAINT "asap_shipments_cash_receipt_requires_delivery"
    CHECK ("cash_received_at" IS NULL OR ("cash_at_dropoff" AND "status" = 'DELIVERED'));
