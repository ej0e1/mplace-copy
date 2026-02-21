-- AlterTable
ALTER TABLE "products"
  ADD COLUMN "require_email" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "require_whatsapp" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "orders"
  ADD COLUMN "buyer_contact_email" TEXT,
  ADD COLUMN "buyer_whatsapp" TEXT;
