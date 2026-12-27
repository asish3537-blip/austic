CREATE TABLE "paustik_marketplace"."rider_favourites" (
 "agent_id" UUID NOT NULL,
 "kind" TEXT NOT NULL,
 "target_id" UUID NOT NULL,
 "delivery_id" UUID NOT NULL,
 "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "rider_favourites_pkey" PRIMARY KEY ("agent_id","kind","target_id"),
 CONSTRAINT "rider_favourites_kind_check" CHECK ("kind" IN ('KITCHEN','CUSTOMER','ORDER')),
 CONSTRAINT "rider_favourites_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "paustik_marketplace"."delivery_agent_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "rider_favourites_delivery_id_fkey" FOREIGN KEY ("delivery_id") REFERENCES "paustik_marketplace"."deliveries"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "rider_favourites_delivery_id_idx" ON "paustik_marketplace"."rider_favourites"("delivery_id");
CREATE INDEX "rider_favourites_agent_id_created_at_idx" ON "paustik_marketplace"."rider_favourites"("agent_id","created_at" DESC);
