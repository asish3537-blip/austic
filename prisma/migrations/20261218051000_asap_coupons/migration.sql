ALTER TABLE "paustik_marketplace"."asap_shipments"
 ADD COLUMN "discount_paise" INTEGER NOT NULL DEFAULT 0 CHECK ("discount_paise" BETWEEN 0 AND 4900),
 ADD COLUMN "redemption_id" UUID UNIQUE REFERENCES "paustik_marketplace"."coupon_redemptions"("id");
ALTER TABLE "paustik_marketplace"."meals" ADD COLUMN "kitchen_net" DECIMAL(12,2) CHECK ("kitchen_net" > 0);
