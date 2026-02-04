-- Add awaiting_buyer_confirmation to DisputeStatus enum
ALTER TYPE "DisputeStatus" ADD VALUE 'awaiting_buyer_confirmation';

-- Add seller_resolved_at to disputes
ALTER TABLE "disputes"
ADD COLUMN "seller_resolved_at" TIMESTAMP(3);
