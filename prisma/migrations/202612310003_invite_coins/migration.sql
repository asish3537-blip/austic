CREATE TABLE "paustik_marketplace"."invite_rewards" (
 "owner_id" UUID PRIMARY KEY REFERENCES "paustik_marketplace"."users"("id") ON DELETE RESTRICT,
 "code" VARCHAR(10) UNIQUE,
 "issued_at" TIMESTAMPTZ(6),
 "first_open" UUID,
 "inviter_id" UUID REFERENCES "paustik_marketplace"."users"("id") ON DELETE RESTRICT,
 "resolved_at" TIMESTAMPTZ(6),
 CHECK ("owner_id" <> "inviter_id"),
 CHECK (("code" IS NULL) = ("issued_at" IS NULL)),
 CHECK ("inviter_id" IS NULL OR ("resolved_at" IS NOT NULL AND "first_open" IS NOT NULL))
);
CREATE INDEX "invite_rewards_inviter_id_idx" ON "paustik_marketplace"."invite_rewards"("inviter_id");
