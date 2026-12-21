-- CreateEnum
CREATE TYPE "PhotoKind" AS ENUM ('PHOTO', 'VIDEO', 'FLOOR_PLAN');

-- CreateEnum
CREATE TYPE "OwnershipType" AS ENUM ('FREEHOLD', 'COOPERATIVE', 'LEASEHOLD');

-- CreateEnum
CREATE TYPE "SaleType" AS ENUM ('RESALE', 'NEW_BOOKING');

-- CreateEnum
CREATE TYPE "ParkingType" AS ENUM ('NONE', 'OPEN', 'COVERED', 'BOTH');

-- CreateEnum
CREATE TYPE "WaterSource" AS ENUM ('MUNICIPAL', 'BOREWELL', 'BOTH');

-- CreateEnum
CREATE TYPE "FlooringType" AS ENUM ('MARBLE', 'VITRIFIED', 'TILES', 'WOODEN', 'GRANITE', 'CEMENT');

-- CreateEnum
CREATE TYPE "OverlookingType" AS ENUM ('ROAD', 'GARDEN', 'PARK', 'POOL', 'CLUBHOUSE');

-- CreateEnum
CREATE TYPE "PreferredTenant" AS ENUM ('ANY', 'FAMILY', 'BACHELOR', 'COMPANY');

-- CreateEnum
CREATE TYPE "EnquiryKind" AS ENUM ('ENQUIRY', 'CALLBACK', 'VISIT');

-- AlterTable
ALTER TABLE "Enquiry" ADD COLUMN     "confirmedAt" TIMESTAMP(3),
ADD COLUMN     "kind" "EnquiryKind" NOT NULL DEFAULT 'ENQUIRY',
ADD COLUMN     "preferredDate" TIMESTAMP(3),
ADD COLUMN     "preferredSlot" "VerificationSlot";

-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "brokerage" INTEGER,
ADD COLUMN     "flooring" "FlooringType",
ADD COLUMN     "gatedSociety" BOOLEAN,
ADD COLUMN     "lockInMonths" INTEGER,
ADD COLUMN     "nonVegAllowed" BOOLEAN,
ADD COLUMN     "overlooking" "OverlookingType"[] DEFAULT ARRAY[]::"OverlookingType"[],
ADD COLUMN     "ownership" "OwnershipType",
ADD COLUMN     "parking" "ParkingType",
ADD COLUMN     "petsAllowed" BOOLEAN,
ADD COLUMN     "preferredTenant" "PreferredTenant",
ADD COLUMN     "saleType" "SaleType",
ADD COLUMN     "waterSource" "WaterSource",
ADD COLUMN     "whatsappOptIn" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "ListingPhoto" ADD COLUMN     "externalUrl" TEXT,
ADD COLUMN     "kind" "PhotoKind" NOT NULL DEFAULT 'PHOTO';

-- AlterTable
ALTER TABLE "Locality" ADD COLUMN     "nearbyFetchedAt" TIMESTAMP(3),
ADD COLUMN     "nearbyPlaces" JSONB;

-- CreateTable
CREATE TABLE "GuestContactOtp" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuestContactOtp_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GuestContactOtp_listingId_phone_createdAt_idx" ON "GuestContactOtp"("listingId", "phone", "createdAt");

-- CreateIndex
CREATE INDEX "GuestContactOtp_phone_createdAt_idx" ON "GuestContactOtp"("phone", "createdAt");

-- CreateIndex
CREATE INDEX "ListingPhoto_listingId_kind_idx" ON "ListingPhoto"("listingId", "kind");

-- AddForeignKey
ALTER TABLE "GuestContactOtp" ADD CONSTRAINT "GuestContactOtp_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

