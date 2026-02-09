-- AlterTable
ALTER TABLE "users" ADD COLUMN     "bank_name" TEXT,
ADD COLUMN     "account_holder_name" TEXT,
ADD COLUMN     "account_number" TEXT;

-- AlterTable
ALTER TABLE "withdrawals" ADD COLUMN     "bank_snapshot" TEXT;
