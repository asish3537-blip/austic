ALTER TABLE "paustik_marketplace"."rider_tip_payments"
 ADD COLUMN "refund_requested_at" TIMESTAMPTZ(6),
 ADD COLUMN "provider_refund_id" TEXT UNIQUE,
 ADD COLUMN "refunded_at" TIMESTAMPTZ(6);
