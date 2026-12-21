-- Phase 0: foundations and hygiene.
-- Fixes FK/nullability mismatches, converts Lead statuses to an enum, stores
-- saved-search filters as JSONB, relaxes entitlements for quotas and drops the
-- unused Plan.planId field. Existing rows are backfilled in place.

-- CreateEnum
CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'CONTACTED', 'VISIT_PLANNED', 'CLOSED');

-- Backfill enquiry statuses before switching the column type.
ALTER TABLE "Enquiry" ADD COLUMN "status_new" "LeadStatus" NOT NULL DEFAULT 'NEW';
UPDATE "Enquiry" SET "status_new" = CASE "status"
  WHEN 'Contacted' THEN 'CONTACTED'::"LeadStatus"
  WHEN 'Visit planned' THEN 'VISIT_PLANNED'::"LeadStatus"
  WHEN 'Closed' THEN 'CLOSED'::"LeadStatus"
  ELSE 'NEW'::"LeadStatus"
END;
ALTER TABLE "Enquiry" DROP COLUMN "status";
ALTER TABLE "Enquiry" RENAME COLUMN "status_new" TO "status";

-- DropIndex
DROP INDEX "Entitlement_userId_key";

-- DropIndex
DROP INDEX "Plan_planId_key";

-- AlterTable: nullable user references match ON DELETE SET NULL
ALTER TABLE "Enquiry" ALTER COLUMN "seekerId" DROP NOT NULL,
ALTER COLUMN "providerId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Entitlement" ADD COLUMN     "quota" INTEGER,
ADD COLUMN     "used" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "planId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Invoice" ALTER COLUMN "userId" DROP NOT NULL,
ALTER COLUMN "planId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "LeadNote" ALTER COLUMN "authorId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Plan" DROP COLUMN "planId",
ADD COLUMN     "quota" INTEGER NOT NULL DEFAULT 1;

-- AlterTable: saved-search filters move from JSON text to JSONB
ALTER TABLE "SavedSearch" ALTER COLUMN "filters" TYPE JSONB USING (
  CASE WHEN "filters" IS NULL OR btrim("filters") = '' THEN '{}'::jsonb
       ELSE "filters"::jsonb END
);

-- CreateIndex
CREATE INDEX "Enquiry_providerId_createdAt_idx" ON "Enquiry"("providerId", "createdAt");

-- CreateIndex
CREATE INDEX "Enquiry_providerId_status_idx" ON "Enquiry"("providerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Entitlement_userId_planId_key" ON "Entitlement"("userId", "planId");
