-- Widen the existing status check atomically. No rows are deleted or backfilled.
BEGIN;
SET LOCAL lock_timeout = '3s';
ALTER TABLE paustik_marketplace.kitchen_tips
 ADD CONSTRAINT kitchen_tip_payment_v2 CHECK (
   payment_status IN ('PENDING','CAPTURED','REFUND_PENDING','REFUNDED','REVIEW')
   OR (payment_status IN ('CREDIT_REQUESTED','WALLET_CREDITED')
    AND refund_requested_at IS NOT NULL AND provider_refund_id IS NULL AND refunded_paise=0
    AND payout_status NOT IN ('CLAIMED','PAID')
    AND (payment_status <> 'WALLET_CREDITED' OR refunded_at IS NOT NULL))
 ) NOT VALID;
ALTER TABLE paustik_marketplace.kitchen_tips DROP CONSTRAINT kitchen_tip_payment;
ALTER TABLE paustik_marketplace.kitchen_tips RENAME CONSTRAINT kitchen_tip_payment_v2 TO kitchen_tip_payment;
COMMIT;
ALTER TABLE paustik_marketplace.kitchen_tips VALIDATE CONSTRAINT kitchen_tip_payment;
