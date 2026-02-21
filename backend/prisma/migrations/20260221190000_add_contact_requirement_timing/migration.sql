-- AlterTable
ALTER TABLE "products"
  ADD COLUMN "require_contact_after_payment" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "contact_instruction" TEXT;
