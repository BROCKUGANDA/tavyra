-- Structured geocode coordinates on Case (populated at intake only when
-- TAVYRA_GEOCODE_ENABLED=true and the Nominatim geocode succeeds).
ALTER TABLE "Case" ADD COLUMN "latitude" DOUBLE PRECISION;
ALTER TABLE "Case" ADD COLUMN "longitude" DOUBLE PRECISION;
