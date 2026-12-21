-- CreateEnum
CREATE TYPE "VerificationLevel" AS ENUM ('PHONE', 'REVIEWED', 'PHYSICALLY');

-- CreateEnum
CREATE TYPE "VerificationSlot" AS ENUM ('MORNING', 'AFTERNOON', 'EVENING');

-- CreateEnum
CREATE TYPE "VerificationRequestStatus" AS ENUM ('REQUESTED', 'COMPLETED', 'DECLINED', 'CANCELLED');

-- AlterTable
ALTER TABLE "AgentApplication" ADD COLUMN     "reraNumber" TEXT;

-- AlterTable
ALTER TABLE "Enquiry" ADD COLUMN     "respondedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "availabilityConfirmedAt" TIMESTAMP(3),
ADD COLUMN     "reraNumber" TEXT;

-- AlterTable
ALTER TABLE "ListingPhoto" ADD COLUMN     "perceptualHash" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "reraNumber" TEXT;

-- CreateTable
CREATE TABLE "ListingVerification" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "level" "VerificationLevel" NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL,
    "verifiedById" TEXT,
    "visitNotes" TEXT,
    "evidence" JSONB,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ListingVerification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationRequest" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "preferredDate" TIMESTAMP(3) NOT NULL,
    "slot" "VerificationSlot" NOT NULL,
    "status" "VerificationRequestStatus" NOT NULL DEFAULT 'REQUESTED',
    "adminNote" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VerificationRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ListingVerification_listingId_level_expiresAt_idx" ON "ListingVerification"("listingId", "level", "expiresAt");

-- CreateIndex
CREATE INDEX "ListingVerification_verifiedById_idx" ON "ListingVerification"("verifiedById");

-- CreateIndex
CREATE INDEX "VerificationRequest_listingId_status_idx" ON "VerificationRequest"("listingId", "status");

-- CreateIndex
CREATE INDEX "VerificationRequest_status_preferredDate_idx" ON "VerificationRequest"("status", "preferredDate");

-- CreateIndex
CREATE INDEX "VerificationRequest_requestedById_idx" ON "VerificationRequest"("requestedById");

-- CreateIndex
CREATE INDEX "ListingPhoto_perceptualHash_idx" ON "ListingPhoto"("perceptualHash");

-- AddForeignKey
ALTER TABLE "ListingVerification" ADD CONSTRAINT "ListingVerification_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ListingVerification" ADD CONSTRAINT "ListingVerification_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationRequest" ADD CONSTRAINT "VerificationRequest_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationRequest" ADD CONSTRAINT "VerificationRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

