CREATE TABLE "paustik_marketplace"."positive_pay_point_awards" (
 "order_id" UUID NOT NULL PRIMARY KEY REFERENCES "paustik_marketplace"."orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "user_id" UUID NOT NULL REFERENCES "paustik_marketplace"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "points" INTEGER NOT NULL CHECK ("points" >= 0),
 "eligible_paise" INTEGER NOT NULL CHECK ("eligible_paise" >= 0),
 "rate" INTEGER NOT NULL CHECK ("rate" BETWEEN 0 AND 1000),
 "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "positive_pay_point_awards_user_id_created_at_idx" ON "paustik_marketplace"."positive_pay_point_awards"("user_id","created_at");
