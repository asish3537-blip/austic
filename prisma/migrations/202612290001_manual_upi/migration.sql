CREATE TABLE "paustik_marketplace"."manual_upi_destinations" (
 "destination_id" UUID PRIMARY KEY REFERENCES "paustik_marketplace"."payout_destinations"("id") ON DELETE RESTRICT,
 "user_id" UUID NOT NULL REFERENCES "paustik_marketplace"."users"("id") ON DELETE RESTRICT,
 "encrypted_vpa" TEXT NOT NULL,
 "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "paustik_marketplace"."manual_upi_reviews" (
 "payout_id" UUID PRIMARY KEY REFERENCES "paustik_marketplace"."payouts"("id") ON DELETE RESTRICT,
 "admin_id" UUID NOT NULL REFERENCES "paustik_marketplace"."users"("id") ON DELETE RESTRICT,
 "settlement_reference" TEXT NOT NULL,
 "beneficiary_name" TEXT NOT NULL,
 "claimed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "paustik_marketplace"."manual_bank_receipts" (
 "reference" TEXT PRIMARY KEY,
 "payout_id" UUID NOT NULL REFERENCES "paustik_marketplace"."payouts"("id") ON DELETE RESTRICT,
 "kind" TEXT NOT NULL CHECK ("kind" IN ('PAYMENT','REVERSAL','NO_DEBIT')),
 "admin_id" UUID NOT NULL REFERENCES "paustik_marketplace"."users"("id") ON DELETE RESTRICT,
 "amount_paise" INTEGER NOT NULL CHECK ("amount_paise">0),
 "recorded_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE ("payout_id","kind")
);
CREATE TABLE "paustik_marketplace"."rider_tip_requests" (
 "id" UUID PRIMARY KEY, "delivery_kind" TEXT NOT NULL CHECK ("delivery_kind" IN ('MEAL','ASAP')),
 "delivery_id" UUID NOT NULL, "rider_id" UUID NOT NULL REFERENCES "paustik_marketplace"."users"("id") ON DELETE RESTRICT,
 "reason" TEXT NOT NULL, "amount_paise" INTEGER NOT NULL CHECK ("amount_paise">0),
 "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE ("delivery_kind","delivery_id")
);
CREATE TABLE "paustik_marketplace"."rider_tip_payments" (
 "id" UUID PRIMARY KEY, "delivery_kind" TEXT NOT NULL CHECK ("delivery_kind" IN ('MEAL','ASAP')),
 "delivery_id" UUID NOT NULL, "payer_id" UUID NOT NULL REFERENCES "paustik_marketplace"."users"("id") ON DELETE RESTRICT,
 "rider_id" UUID NOT NULL REFERENCES "paustik_marketplace"."users"("id") ON DELETE RESTRICT,
 "amount_paise" INTEGER NOT NULL CHECK ("amount_paise">0), "status" TEXT NOT NULL DEFAULT 'CREATING',
 "provider_order_id" TEXT UNIQUE, "provider_payment_id" TEXT UNIQUE, "provider_mode" TEXT NOT NULL CHECK ("provider_mode" IN ('test','live')),
 "captured_at" TIMESTAMPTZ(6), "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE ("delivery_kind","delivery_id","payer_id"), CHECK ("payer_id"<>"rider_id")
);
CREATE INDEX "rider_tip_payments_rider_status_idx" ON "paustik_marketplace"."rider_tip_payments"("rider_id","status");
