CREATE TABLE paustik_marketplace.meal_bookings (
 id uuid PRIMARY KEY, customer_id uuid NOT NULL REFERENCES paustik_marketplace.users(id),
 revision text NOT NULL, selection jsonb NOT NULL, summary jsonb NOT NULL,
 owners text[] NOT NULL, accepted text[] NOT NULL DEFAULT '{}',
 status text NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED','ACCEPTED','DECLINED','WITHDRAWN','PLACED')),
 expires_at timestamptz(6) NOT NULL, created_at timestamptz(6) NOT NULL DEFAULT now(),
 CHECK (cardinality(owners)>0 AND accepted <@ owners)
);
CREATE INDEX meal_bookings_customer_id_status_idx ON paustik_marketplace.meal_bookings(customer_id,status);
CREATE INDEX meal_bookings_owners_idx ON paustik_marketplace.meal_bookings USING gin(owners);
