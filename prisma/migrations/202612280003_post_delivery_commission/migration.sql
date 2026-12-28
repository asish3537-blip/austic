-- Existing orders and earnings are untouched. Additional commission is enabled only in new order snapshots.
ALTER TABLE paustik_marketplace.earnings ADD COLUMN post_delivery_commission_amount decimal(12,2) NOT NULL DEFAULT 0;
ALTER TABLE paustik_marketplace.earnings ADD CONSTRAINT earnings_post_delivery_commission_range CHECK (post_delivery_commission_amount >= 0 AND (post_delivery_commission_amount = 0 OR post_delivery_commission_amount <= commission_amount));
CREATE UNIQUE INDEX payment_ledger_one_post_delivery_commission_per_order ON paustik_marketplace.payment_ledger_entries(order_id) WHERE category = 'PLATFORM_FEE' AND reference LIKE 'post-delivery-commission:%';
