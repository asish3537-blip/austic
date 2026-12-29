ALTER TABLE "paustik_marketplace"."rider_tip_payments"
 ADD COLUMN "rider_net_paise" INTEGER,
 ADD COLUMN "platform_share_paise" INTEGER;
-- PR #168 is unreleased. Backfill any existing sandbox-only rows; block unexpected live rows.
DO $$
BEGIN
 IF EXISTS (SELECT 1 FROM "paustik_marketplace"."rider_tip_payments" WHERE "provider_mode" <> 'test') THEN
  RAISE EXCEPTION 'Unexpected live tip data requires reconciliation';
 END IF;
END $$;
UPDATE "paustik_marketplace"."rider_tip_payments"
 SET "rider_net_paise" = ("amount_paise" * 9 + 5) / 10,
     "platform_share_paise" = "amount_paise" - ("amount_paise" * 9 + 5) / 10;
ALTER TABLE "paustik_marketplace"."rider_tip_payments"
 ALTER COLUMN "rider_net_paise" SET NOT NULL,
 ALTER COLUMN "platform_share_paise" SET NOT NULL,
 ADD CONSTRAINT "rider_tip_split_balanced" CHECK ("rider_net_paise" >= 0 AND "platform_share_paise" >= 0 AND "rider_net_paise" + "platform_share_paise" = "amount_paise");
