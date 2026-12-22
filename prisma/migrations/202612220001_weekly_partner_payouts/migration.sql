-- Additive only: never infer allocations for historical payout requests.
CREATE TABLE "paustik_marketplace"."payout_destinations" (
  "id" UUID NOT NULL, "user_id" UUID NOT NULL,
  "kind" TEXT NOT NULL, "label" TEXT NOT NULL, "provider_contact_id" TEXT NOT NULL,
  "provider_fund_account_id" TEXT NOT NULL, "provider_scope" TEXT NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true, "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payout_destinations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payout_destinations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "paustik_marketplace"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payout_destinations_kind_check" CHECK ("kind" IN ('BANK','UPI'))
);
CREATE UNIQUE INDEX "payout_destinations_provider_fund_account_id_key" ON "paustik_marketplace"."payout_destinations"("provider_fund_account_id");
CREATE INDEX "payout_destinations_user_id_active_idx" ON "paustik_marketplace"."payout_destinations"("user_id","active");
ALTER TABLE "paustik_marketplace"."payouts" ADD COLUMN "destination_id" UUID, ADD COLUMN "week_cutoff" TIMESTAMPTZ(6),
  ADD COLUMN "gross_amount" DECIMAL(12,2), ADD COLUMN "commission_amount" DECIMAL(12,2),
  ADD COLUMN "provider_status" TEXT, ADD COLUMN "provider_utr" TEXT, ADD COLUMN "provider_scope" TEXT, ADD COLUMN "last_checked_at" TIMESTAMPTZ(6);
ALTER TABLE "paustik_marketplace"."payouts" ADD CONSTRAINT "payouts_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "paustik_marketplace"."payout_destinations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "paustik_marketplace"."earnings" ADD COLUMN "payout_id" UUID;
ALTER TABLE "paustik_marketplace"."earnings" ADD CONSTRAINT "earnings_payout_id_fkey" FOREIGN KEY ("payout_id") REFERENCES "paustik_marketplace"."payouts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "earnings_payout_id_idx" ON "paustik_marketplace"."earnings"("payout_id");
