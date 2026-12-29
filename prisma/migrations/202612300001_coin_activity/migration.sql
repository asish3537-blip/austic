CREATE TABLE "paustik_marketplace"."coin_activities" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "kind" TEXT NOT NULL CHECK ("kind" IN ('DAILY_LOGIN','REDEMPTION')),
  "delta" INTEGER NOT NULL CHECK (("kind"='DAILY_LOGIN' AND "delta"=10) OR ("kind"='REDEMPTION' AND "delta"=-500)),
  "reference" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "coin_activities_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "coin_activities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "paustik_marketplace"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "coin_activities_reference_key" ON "paustik_marketplace"."coin_activities"("reference");
CREATE INDEX "coin_activities_user_id_created_at_idx" ON "paustik_marketplace"."coin_activities"("user_id","created_at");
