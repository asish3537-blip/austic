SET search_path TO "paustik_marketplace";
-- CreateTable
CREATE TABLE "asap_shipments" (
    "id" UUID NOT NULL,
    "sender_id" UUID NOT NULL,
    "courier_id" UUID,
    "pickup" TEXT NOT NULL,
    "dropoff" TEXT NOT NULL,
    "pickup_area" TEXT NOT NULL,
    "dropoff_area" TEXT NOT NULL,
    "pickup_latitude" DOUBLE PRECISION NOT NULL,
    "pickup_longitude" DOUBLE PRECISION NOT NULL,
    "dropoff_latitude" DOUBLE PRECISION NOT NULL,
    "dropoff_longitude" DOUBLE PRECISION NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "size_cm" INTEGER[],
    "grams" INTEGER NOT NULL,
    "distance_meters" INTEGER NOT NULL,
    "payout_rupees" INTEGER NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'OFFERED',
    "declined_by" UUID[] DEFAULT ARRAY[]::UUID[],
    "offer_ends_at" TIMESTAMPTZ(6) NOT NULL,
    "handover_nonce" TEXT NOT NULL,
    "failed_attempts" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "asap_shipments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "asap_shipments_sender_id_created_at_idx" ON "asap_shipments"("sender_id", "created_at");

-- CreateIndex
CREATE INDEX "asap_shipments_courier_id_status_idx" ON "asap_shipments"("courier_id", "status");

-- CreateIndex
CREATE INDEX "asap_shipments_status_offer_ends_at_idx" ON "asap_shipments"("status", "offer_ends_at");

-- AddForeignKey
ALTER TABLE "asap_shipments" ADD CONSTRAINT "asap_shipments_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asap_shipments" ADD CONSTRAINT "asap_shipments_courier_id_fkey" FOREIGN KEY ("courier_id") REFERENCES "delivery_agent_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
