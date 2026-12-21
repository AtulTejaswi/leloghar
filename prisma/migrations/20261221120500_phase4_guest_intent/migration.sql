-- AlterTable
ALTER TABLE "GuestContactOtp" ADD COLUMN     "kind" "EnquiryKind" NOT NULL DEFAULT 'ENQUIRY',
ADD COLUMN     "preferredDate" TIMESTAMP(3),
ADD COLUMN     "preferredSlot" "VerificationSlot";

