CREATE TABLE paustik_marketplace.profile_contact_ids (
  user_id uuid PRIMARY KEY REFERENCES paustik_marketplace.users(id) ON DELETE CASCADE,
  code varchar(8) NOT NULL UNIQUE CHECK (code ~ '^[CMA][0-9]{6}[A-Z]$')
);
