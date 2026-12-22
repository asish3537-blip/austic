-- A fresh, leg-specific rider opt-in. Old geofence consent does not expose rider coordinates.
ALTER TABLE "paustik_marketplace"."deliveries" ADD COLUMN "live_location_audience" TEXT;
ALTER TABLE "paustik_marketplace"."deliveries" ADD CONSTRAINT "deliveries_live_location_audience_check"
CHECK ("live_location_audience" IS NULL OR "live_location_audience" IN ('MOTHER','CUSTOMER'));
