-- Additive standalone gratitude ledger. Existing meal payment, wallet, earnings and payout tables are unchanged.
CREATE TABLE paustik_marketplace.kitchen_tips (
 id uuid PRIMARY KEY, order_id uuid NOT NULL UNIQUE REFERENCES paustik_marketplace.orders(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 beneficiary_id uuid NOT NULL REFERENCES paustik_marketplace.users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 gross_paise integer NOT NULL, kitchen_paise integer NOT NULL, platform_paise integer NOT NULL,
 provider_mode text NOT NULL, provider_order_id text NOT NULL UNIQUE, provider_payment_id text UNIQUE,
 payment_status text NOT NULL DEFAULT 'PENDING', captured_at timestamptz(6),
 refunded_paise integer NOT NULL DEFAULT 0, refund_requested_at timestamptz(6), refund_reason text,
 provider_refund_id text UNIQUE, refunded_at timestamptz(6), disputed_at timestamptz(6),
 payout_status text NOT NULL DEFAULT 'NONE', encrypted_vpa text, masked_vpa text, payout_requested_at timestamptz(6),
 claim_admin_id uuid REFERENCES paustik_marketplace.users(id) ON DELETE RESTRICT ON UPDATE CASCADE, claim_beneficiary_name text,
 settlement_reference text, verified_funds_paise integer, payout_claimed_at timestamptz(6), payout_paid_at timestamptz(6),
 created_at timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at timestamptz(6) NOT NULL,
 CONSTRAINT kitchen_tip_split CHECK (gross_paise BETWEEN 100 AND 50000 AND platform_paise=(gross_paise+5)/10 AND kitchen_paise=gross_paise-platform_paise),
 CONSTRAINT kitchen_tip_mode CHECK (provider_mode IN ('test','live')),
 CONSTRAINT kitchen_tip_payment CHECK (payment_status IN ('PENDING','CAPTURED','REFUND_PENDING','REFUNDED','REVIEW')),
 CONSTRAINT kitchen_tip_capture CHECK (payment_status='PENDING' OR (provider_payment_id IS NOT NULL AND captured_at IS NOT NULL)),
 CONSTRAINT kitchen_tip_refund CHECK (refunded_paise BETWEEN 0 AND gross_paise AND (payment_status<>'REFUNDED' OR (refunded_paise=gross_paise AND refunded_at IS NOT NULL))),
 CONSTRAINT kitchen_tip_payout CHECK (payout_status IN ('NONE','REQUESTED','CLAIMED','PAID','REJECTED','NO_DEBIT','REVERSED')),
 CONSTRAINT kitchen_tip_destination CHECK (payout_status NOT IN ('REQUESTED','CLAIMED','PAID','NO_DEBIT','REVERSED') OR (encrypted_vpa IS NOT NULL AND masked_vpa IS NOT NULL AND payout_requested_at IS NOT NULL)),
 CONSTRAINT kitchen_tip_claim CHECK (payout_status NOT IN ('CLAIMED','PAID','NO_DEBIT','REVERSED') OR (claim_admin_id IS NOT NULL AND claim_beneficiary_name IS NOT NULL AND settlement_reference IS NOT NULL AND verified_funds_paise>=kitchen_paise AND payout_claimed_at IS NOT NULL)),
 CONSTRAINT kitchen_tip_paid CHECK (payout_status NOT IN ('PAID','REVERSED') OR payout_paid_at IS NOT NULL)
);
CREATE INDEX kitchen_tips_beneficiary_id_created_at_idx ON paustik_marketplace.kitchen_tips(beneficiary_id, created_at DESC);
CREATE INDEX kitchen_tips_payment_status_payout_status_created_at_idx ON paustik_marketplace.kitchen_tips(payment_status,payout_status,created_at);
CREATE TABLE paustik_marketplace.kitchen_tip_bank_receipts(
 id uuid PRIMARY KEY, tip_id uuid NOT NULL REFERENCES paustik_marketplace.kitchen_tips(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 reference text NOT NULL UNIQUE, kind text NOT NULL CHECK(kind IN ('PAYMENT','NO_DEBIT','REVERSAL')), amount_paise integer NOT NULL CHECK(amount_paise>0),
 admin_id uuid NOT NULL REFERENCES paustik_marketplace.users(id) ON DELETE RESTRICT ON UPDATE CASCADE, created_at timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(tip_id,kind)
);
