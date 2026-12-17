ALTER TABLE "paustik_marketplace"."delivery_agent_profiles"
  ADD COLUMN "business_afternoon" BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN "business_evening" BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE "paustik_marketplace"."asap_shipments"
  ADD COLUMN "business_fee_paise" INTEGER NOT NULL DEFAULT 0 CHECK ("business_fee_paise" >= 0);
