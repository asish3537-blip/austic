ALTER TABLE "paustik_marketplace"."kitchens"
  ADD COLUMN "weekly_cooking_lead_minutes" INTEGER NOT NULL DEFAULT 60
  CHECK ("weekly_cooking_lead_minutes" BETWEEN 0 AND 360);
ALTER TABLE "paustik_marketplace"."orders"
  ADD COLUMN "weekly_payment_due_at" TIMESTAMPTZ(6);
CREATE INDEX "orders_payment_status_weekly_payment_due_at_idx"
  ON "paustik_marketplace"."orders" ("payment_status", "weekly_payment_due_at");
ALTER TABLE "paustik_marketplace"."menus"
  ADD COLUMN "released_single_servings" INTEGER NOT NULL DEFAULT 0 CHECK ("released_single_servings" >= 0);
