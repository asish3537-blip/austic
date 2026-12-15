ALTER TABLE "paustik_marketplace"."pilot_orders"
  DROP CONSTRAINT "pilot_order_positive_amount",
  ADD CONSTRAINT "pilot_order_positive_amount" CHECK (
    "quantity" > 0 AND "quantity" <= 3 AND "currency" = 'INR' AND (
      ("status" = 'PRACTICE_PARCEL_PLACED' AND "payment_status" = 'SIMULATED'
        AND "amount_paise" = 0 AND "provider_order_id" IS NULL AND "provider_payment_id" IS NULL)
      OR ("status" <> 'PRACTICE_PARCEL_PLACED' AND "amount_paise" > 0)
    )
  );
