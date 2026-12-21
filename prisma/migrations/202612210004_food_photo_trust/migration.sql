-- Additive: existing photos are unverified until reviewed. No existing evidence is altered.
ALTER TABLE "paustik_marketplace"."food_products"
  ADD COLUMN "photo_verification_hash" TEXT,
  ADD COLUMN "photo_verified" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "paustik_marketplace"."asap_evidence"
  ADD COLUMN "pickup" TEXT,
  ADD COLUMN "pickup_verified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "delivered_verified" BOOLEAN NOT NULL DEFAULT false;
