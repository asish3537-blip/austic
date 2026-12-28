-- Add kitchen-owned fleets without reclassifying existing orders or riders.
ALTER TABLE paustik_marketplace.kitchens ADD COLUMN delivery_per_km_paise integer, ADD COLUMN own_fleet boolean NOT NULL DEFAULT false;
ALTER TABLE paustik_marketplace.kitchens ADD CONSTRAINT kitchen_fee_minimum CHECK (delivery_fee_paise IS NULL OR delivery_fee_paise = 0 OR delivery_fee_paise BETWEEN 900 AND 20000);
ALTER TABLE paustik_marketplace.kitchens ADD CONSTRAINT kitchen_distance_fee CHECK (delivery_per_km_paise IS NULL OR (delivery_per_km_paise BETWEEN 1 AND 20000 AND delivery_fee_paise IS NOT NULL AND delivery_fee_paise >= 900));
ALTER TABLE paustik_marketplace.orders ADD COLUMN own_fleet boolean NOT NULL DEFAULT false;
ALTER TABLE paustik_marketplace.delivery_agent_profiles ADD COLUMN fleet_kitchen_id uuid REFERENCES paustik_marketplace.kitchens(id) ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX delivery_agent_profiles_fleet_kitchen_id_idx ON paustik_marketplace.delivery_agent_profiles(fleet_kitchen_id);
CREATE TABLE paustik_marketplace.kitchen_rider_invites (
 token_hash text PRIMARY KEY, kitchen_id uuid NOT NULL REFERENCES paustik_marketplace.kitchens(id) ON DELETE CASCADE ON UPDATE CASCADE,
 email text NOT NULL, expires_at timestamptz(6) NOT NULL, used_at timestamptz(6)
);
CREATE INDEX kitchen_rider_invites_kitchen_id_expires_at_idx ON paustik_marketplace.kitchen_rider_invites(kitchen_id,expires_at);
