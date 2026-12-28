-- Optional flat customer charge; NULL preserves the existing fare for every kitchen.
ALTER TABLE "paustik_marketplace"."kitchens" ADD COLUMN "delivery_fee_paise" INTEGER;
ALTER TABLE "paustik_marketplace"."kitchens" ADD CONSTRAINT "kitchen_delivery_fee_range" CHECK ("delivery_fee_paise" BETWEEN 0 AND 20000);
ALTER TABLE "paustik_marketplace"."deliveries" ADD COLUMN "kitchen_offer_agent_id" UUID REFERENCES "paustik_marketplace"."delivery_agent_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "paustik_marketplace"."deliveries" ADD COLUMN "kitchen_offer_expires_at" TIMESTAMPTZ(6);
CREATE INDEX "deliveries_kitchen_offer_expires_at_idx" ON "paustik_marketplace"."deliveries"("kitchen_offer_expires_at");
CREATE TABLE "paustik_marketplace"."kitchen_favourite_riders" (
  "kitchen_id" UUID NOT NULL REFERENCES "paustik_marketplace"."kitchens"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "agent_id" UUID NOT NULL REFERENCES "paustik_marketplace"."delivery_agent_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("kitchen_id","agent_id")
);
CREATE INDEX "kitchen_favourite_riders_agent_id_idx" ON "paustik_marketplace"."kitchen_favourite_riders"("agent_id");
