-- Keep every existing user ID, role, wallet, order and profile. A linked
-- workspace is a distinct authorization principal sharing only login identity.
BEGIN;
ALTER TABLE "paustik_marketplace"."users"
  ADD COLUMN "identity_owner_id" UUID;
ALTER TABLE "paustik_marketplace"."users"
  ADD CONSTRAINT "users_identity_owner_id_fkey" FOREIGN KEY ("identity_owner_id")
  REFERENCES "paustik_marketplace"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "users_linked_workspace_no_credentials" CHECK (
    "identity_owner_id" IS NULL OR (
      "identity_owner_id" <> "id" AND "role" <> 'ADMIN' AND "phone" IS NULL
      AND "username" IS NULL AND "google_subject" IS NULL
    )
  );
CREATE UNIQUE INDEX "users_identity_owner_id_role_key" ON "paustik_marketplace"."users"("identity_owner_id","role");
-- The primary sign-in identity remains globally unique. Only linked
-- role principals may repeat its actual email (for delivery of notices).
CREATE UNIQUE INDEX "users_identity_email_key" ON "paustik_marketplace"."users"("email") WHERE "identity_owner_id" IS NULL;
CREATE INDEX "users_email_idx" ON "paustik_marketplace"."users"("email");
DROP INDEX "paustik_marketplace"."users_email_key";

CREATE FUNCTION "paustik_marketplace"."validate_role_workspace"() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE root_record "paustik_marketplace"."users"%ROWTYPE;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.identity_owner_id IS DISTINCT FROM OLD.identity_owner_id THEN
      RAISE EXCEPTION 'Workspace identity cannot be reassigned';
    END IF;
    IF NEW.identity_owner_id IS NULL AND
       (NEW.email IS DISTINCT FROM OLD.email OR NEW.role IS DISTINCT FROM OLD.role) AND
       EXISTS (SELECT 1 FROM "paustik_marketplace"."users" WHERE identity_owner_id=NEW.id) THEN
      RAISE EXCEPTION 'Manage linked workspaces before changing primary email or role';
    END IF;
  END IF;
  IF NEW.identity_owner_id IS NOT NULL THEN
    SELECT * INTO root_record FROM "paustik_marketplace"."users" WHERE id=NEW.identity_owner_id FOR UPDATE;
    IF NOT FOUND OR root_record.identity_owner_id IS NOT NULL OR root_record.role='ADMIN'
       OR root_record.role=NEW.role OR root_record.email<>NEW.email THEN
      RAISE EXCEPTION 'Invalid linked role workspace';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "users_validate_role_workspace"
  BEFORE INSERT OR UPDATE OF identity_owner_id,email,role,phone,username,google_subject
  ON "paustik_marketplace"."users"
  FOR EACH ROW EXECUTE FUNCTION "paustik_marketplace"."validate_role_workspace"();
COMMIT;
