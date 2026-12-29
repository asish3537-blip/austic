ALTER TABLE "paustik_marketplace"."rider_tip_payments"
 ADD COLUMN "test_settled_at" TIMESTAMPTZ(6),
 ADD COLUMN "test_settled_by" UUID,
 ADD COLUMN "test_fee_paise" INTEGER,
 ADD COLUMN "test_tax_paise" INTEGER,
 ADD COLUMN "test_withdrawal_id" UUID;
CREATE TABLE "paustik_marketplace"."rider_tip_test_withdrawals" (
 "id" UUID PRIMARY KEY,
 "tip_id" UUID NOT NULL REFERENCES "paustik_marketplace"."rider_tip_payments"("id") ON DELETE RESTRICT,
 "rider_id" UUID NOT NULL REFERENCES "paustik_marketplace"."users"("id") ON DELETE RESTRICT,
 "destination_id" UUID NOT NULL REFERENCES "paustik_marketplace"."payout_destinations"("id") ON DELETE RESTRICT,
 "amount_paise" INTEGER NOT NULL CHECK ("amount_paise">0),
 "status" TEXT NOT NULL CHECK ("status" IN ('REQUESTED','CLAIMED','SIMULATED_PAID','REJECTED','REVERSED')),
 "admin_id" UUID REFERENCES "paustik_marketplace"."users"("id") ON DELETE RESTRICT,
 "simulated_receipt" TEXT UNIQUE,
 "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updated_at" TIMESTAMPTZ(6) NOT NULL
);
ALTER TABLE "paustik_marketplace"."rider_tip_payments" ADD CONSTRAINT "rider_tip_test_withdrawal_fk" FOREIGN KEY ("test_withdrawal_id") REFERENCES "paustik_marketplace"."rider_tip_test_withdrawals"("id") ON DELETE RESTRICT;
CREATE INDEX "rider_tip_test_withdrawals_rider_status_idx" ON "paustik_marketplace"."rider_tip_test_withdrawals"("rider_id","status");
