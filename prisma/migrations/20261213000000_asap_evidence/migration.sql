CREATE TABLE "paustik_marketplace"."asap_evidence" (
  "shipment_id" UUID PRIMARY KEY REFERENCES "paustik_marketplace"."asap_shipments"("id") ON DELETE CASCADE,
  "reference" TEXT,
  "delivered" TEXT
);
