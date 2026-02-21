/*
  Warnings:

  - You are about to drop the column `fiuu_ref_no` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `fiuu_transaction_id` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `fiuu_ref_no` on the `transactions` table. All the data in the column will be lost.
  - You are about to drop the column `fiuu_transaction_id` on the `transactions` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "orders" DROP COLUMN "fiuu_ref_no",
DROP COLUMN "fiuu_transaction_id";

-- AlterTable
ALTER TABLE "site_announcements" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "transactions" DROP COLUMN "fiuu_ref_no",
DROP COLUMN "fiuu_transaction_id";

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "email_verification_expires" TIMESTAMP(3),
ADD COLUMN     "email_verification_token" TEXT,
ADD COLUMN     "is_email_verified" BOOLEAN NOT NULL DEFAULT false;
