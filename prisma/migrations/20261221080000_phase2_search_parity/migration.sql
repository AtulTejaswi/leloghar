-- Phase 2: search and filter parity
-- Enums, multi-select/search fields, map coordinates and text-search indexes.

-- CreateEnum
CREATE TYPE "PropertyCategory" AS ENUM ('RESIDENTIAL', 'COMMERCIAL', 'PLOT');

-- AlterEnum
ALTER TYPE "AreaUnit" ADD VALUE 'GUNTHA';
ALTER TYPE "AreaUnit" ADD VALUE 'ACRE';
ALTER TYPE "AreaUnit" ADD VALUE 'HECTARE';

-- AlterTable
ALTER TABLE "Listing" ADD COLUMN "lat" DOUBLE PRECISION,
ADD COLUMN "lng" DOUBLE PRECISION,
ADD COLUMN "possessionYear" INTEGER;

-- AlterTable
ALTER TABLE "Locality" ADD COLUMN "lat" DOUBLE PRECISION,
ADD COLUMN "lng" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "PropertyType" ADD COLUMN "category" "PropertyCategory" NOT NULL DEFAULT 'RESIDENTIAL';

-- Backfill categories for existing taxonomy.
UPDATE "PropertyType" SET "category" = 'PLOT', "residential" = true WHERE "slug" IN ('plot', 'agricultural-land');
UPDATE "PropertyType" SET "category" = 'COMMERCIAL', "residential" = false WHERE "slug" IN ('office', 'shop', 'showroom', 'warehouse');
UPDATE "PropertyType" SET "category" = 'RESIDENTIAL', "residential" = true WHERE "category" = 'RESIDENTIAL';

-- Approximate Pune locality centres (used only for coarse map pins).
UPDATE "Locality" SET "lat" = 18.5074, "lng" = 73.8077 WHERE "slug" = 'kothrud';
UPDATE "Locality" SET "lat" = 18.5590, "lng" = 73.7868 WHERE "slug" = 'baner';
UPDATE "Locality" SET "lat" = 18.5595, "lng" = 73.8078 WHERE "slug" = 'aundh';
UPDATE "Locality" SET "lat" = 18.5975, "lng" = 73.7620 WHERE "slug" = 'wakad';
UPDATE "Locality" SET "lat" = 18.5913, "lng" = 73.7389 WHERE "slug" = 'hinjewadi-phase-1';
UPDATE "Locality" SET "lat" = 18.5983, "lng" = 73.7125 WHERE "slug" = 'hinjewadi-phase-2';
UPDATE "Locality" SET "lat" = 18.5975, "lng" = 73.7997 WHERE "slug" = 'pimple-saudagar';
UPDATE "Locality" SET "lat" = 18.6279, "lng" = 73.8009 WHERE "slug" = 'pimpri';
UPDATE "Locality" SET "lat" = 18.6512, "lng" = 73.7697 WHERE "slug" = 'nigdi';
UPDATE "Locality" SET "lat" = 18.6417, "lng" = 73.7997 WHERE "slug" = 'chinchwad';
UPDATE "Locality" SET "lat" = 18.5515, "lng" = 73.9430 WHERE "slug" = 'kharadi';
UPDATE "Locality" SET "lat" = 18.5679, "lng" = 73.9143 WHERE "slug" = 'viman-nagar';
UPDATE "Locality" SET "lat" = 18.5484, "lng" = 73.9033 WHERE "slug" = 'kalyani-nagar';
UPDATE "Locality" SET "lat" = 18.5362, "lng" = 73.8939 WHERE "slug" = 'koregaon-park';
UPDATE "Locality" SET "lat" = 18.5089, "lng" = 73.9260 WHERE "slug" = 'hadapsar';
UPDATE "Locality" SET "lat" = 18.5158, "lng" = 73.9280 WHERE "slug" = 'magarpatta-city';
UPDATE "Locality" SET "lat" = 18.4630, "lng" = 73.9000 WHERE "slug" = 'nibm-road';
UPDATE "Locality" SET "lat" = 18.4630, "lng" = 73.8900 WHERE "slug" = 'kondhwa';
UPDATE "Locality" SET "lat" = 18.4870, "lng" = 73.7960 WHERE "slug" = 'warje';
UPDATE "Locality" SET "lat" = 18.5160, "lng" = 73.8410 WHERE "slug" = 'deccan-gymkhana';
UPDATE "Locality" SET "lat" = 18.5308, "lng" = 73.8475 WHERE "slug" = 'shivajinagar';
UPDATE "Locality" SET "lat" = 18.5870, "lng" = 73.8810 WHERE "slug" = 'vishrantwadi';
UPDATE "Locality" SET "lat" = 18.5890, "lng" = 73.8960 WHERE "slug" = 'dhanori';

-- Free-text lookup: trigram indexes for partial names and full-text over listing copy.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS "Locality_name_trgm_idx" ON "Locality" USING GIN ("name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Listing_society_trgm_idx" ON "Listing" USING GIN ("society" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Listing_title_trgm_idx" ON "Listing" USING GIN ("title" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Listing_description_trgm_idx" ON "Listing" USING GIN ("description" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Listing_search_tsv_idx" ON "Listing" USING GIN (
  to_tsvector(
    'simple',
    coalesce("title", '') || ' ' || coalesce("description", '') || ' ' || coalesce("society", '')
  )
);
