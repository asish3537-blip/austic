SET search_path TO "paustik_marketplace";

CREATE TABLE "whatsapp_support_receipts" (
    "message_hash" TEXT NOT NULL PRIMARY KEY,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "whatsapp_support_receipts_created_at_idx"
ON "whatsapp_support_receipts" ("created_at");
