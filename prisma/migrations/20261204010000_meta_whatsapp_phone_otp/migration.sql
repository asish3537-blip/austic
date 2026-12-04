CREATE TABLE "paustik_marketplace"."phone_otp_challenges" (
    "id" UUID NOT NULL,
    "phone_hash" CHAR(64) NOT NULL,
    "purpose" TEXT NOT NULL,
    "code_hash" CHAR(64) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "phone_otp_challenges_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "phone_otp_challenges_phone_hash_purpose_key"
ON "paustik_marketplace"."phone_otp_challenges"("phone_hash", "purpose");

CREATE INDEX "phone_otp_challenges_expires_at_idx"
ON "paustik_marketplace"."phone_otp_challenges"("expires_at");

ALTER TABLE "paustik_marketplace"."users" ADD COLUMN "phone_verified_at" TIMESTAMPTZ(6);
